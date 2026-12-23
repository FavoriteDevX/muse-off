#!/usr/bin/env python3
"""Downloads the Atlas' public sources into src/data/sources.json and brazilStates.json.

Usage: python3 tools/update-atlas-data.py      (needs curl and: pip install openpyxl)

Only published values are stored, each as [value, year]. Anything missing stays
null here; src/data/estimator.ts estimates what the model needs and flags it.
The sources themselves are described in src/data/sourceRegistry.ts.
"""
import concurrent.futures
import csv
import datetime
import io
import json
import pathlib
import re
import subprocess

import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent.parent
HF = "https://huggingface.co/datasets/Anthropic/EconomicIndex/resolve/main/"
IBGE = "https://servicodados.ibge.gov.br/api/v3/"


def world_bank(indicator):
    return f"https://api.worldbank.org/v2/country/all/indicator/{indicator}?format=json&per_page=400&mrnev=1"


def ibge(table, variable, categories="", period="-1"):
    return f"{IBGE}agregados/{table}/periodos/{period}/variaveis/{variable}?localidades=N3%5Ball%5D" + (
        f"&classificacao={categories}" if categories else ""
    )


# Country indicators that are one World Bank series each.
WORLD_BANK = {
    "gdpPerCapitaUsd": "NY.GDP.PCAP.CD",
    "gdpGrowth": "NY.GDP.MKTP.KD.ZG",
    "unemployment": "SL.UEM.TOTL.ZS",
    "giniIndex": "SI.POV.GINI",
    "internetUse": "IT.NET.USER.ZS",
    "electricityAccess": "EG.ELC.ACCS.ZS",
    "governmentEffectiveness": "GOV_WGI_GE.SC",
    "politicalStability": "GOV_WGI_PV.SC",
    "regulatoryQuality": "GOV_WGI_RQ.SC",
}
CNAE = {"J": 117555, "K": 117608, "L": 117666, "M": 117673, "N": 117714, "O": 117774, "P": 117788, "Q": 117810}
PNAD = {"total": 47946, "A": 47947, "C": 60031, "H": 56622, "J-N": 56624, "O-Q": 60032}

URLS = {
    **{name: world_bank(code) for name, code in WORLD_BANK.items()},
    "gdp_fallback": "https://www.imf.org/external/datamapper/api/v1/NGDPDPC",
    "aiReadiness": "https://www.imf.org/external/datamapper/api/v1/AI_PI",
    "adoption": "https://ourworldindata.org/grapher/estimated-share-people-generative-ai.csv",
    "schooling": "https://ourworldindata.org/grapher/average-years-of-schooling.csv",
    "employment": "https://rplumber.ilo.org/data/indicator/?id=EMP_2EMP_SEX_ECO_NB_A&timefrom=2025&timeto=2025&sex=SEX_T&format=.csv",
    "sectors": "https://www.census.gov/hfp/btos/downloads/Sector.xlsx",
    "ai_exposure": HF + "labor_market_impacts/2026_12/job_exposure.csv",
    "robot_exposure": HF + "robot_exposure/robot_exposure_occupations.csv",
    "uf_gdp": ibge(5938, 37),
    "uf_schooling": ibge(7126, 3593, "2%5B6794%5D%7C58%5B2795%5D"),
    "uf_internet": ibge(7307, 9784, "1%5B6795%5D%7C688%5B48534%5D"),
    "uf_unemployment": ibge(4099, 4099),
    "uf_jobs": ibge(5434, 4090, f"888%5B{','.join(map(str, PNAD.values()))}%5D"),
    "uf_formal_jobs": ibge(9418, 707, f"12762%5B{','.join(map(str, CNAE.values()))}%5D"),
    "uf_shapes": IBGE + "malhas/paises/BR?formato=application/vnd.geo%2Bjson&intrarregiao=UF&qualidade=minima",
}
# Codes that differ from ISO 3166-1 alpha-3 in some source.
ALIASES = {"OWID_KOS": "XKX", "KOS": "XKX", "UVK": "XKX", "WBG": "PSE"}
# ISIC Rev. 4 sections in each Atlas sector. CNAE 2.0 uses the same section letters.
ISIC = {"technology": "J", "finance": "K", "manufacturing": "C", "healthcare": "Q", "agriculture": "AH"}
# NAICS sectors in the US Census survey. Agriculture and transport are averaged.
NAICS = {"technology": ["51"], "finance": ["52"], "manufacturing": ["31"], "healthcare": ["62"], "agriculture": ["11", "48"]}
CENSUS_CYCLES = 6
# SOC major groups that stand in for each sector's typical occupations.
SOC_GROUPS = {"technology": ["15"], "finance": ["13"], "manufacturing": ["51"], "healthcare": ["29", "31"], "agriculture": ["45", "53"]}
OCCUPATIONS = {
    "ai_exposure": ["15-1251", "15-1253", "15-1244", "13-2052", "13-2072", "13-2041", "43-5061", "29-2072", "29-1224", "29-1141", "43-5032"],
    "robot_exposure": ["51-9111", "51-4041", "45-2091", "53-3032"],
}
STATES = {
    "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO", "21": "MA", "22": "PI",
    "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL", "28": "SE", "29": "BA", "31": "MG", "32": "ES",
    "33": "RJ", "35": "SP", "41": "PR", "42": "SC", "43": "RS", "50": "MS", "51": "MT", "52": "GO", "53": "DF",
}


def fetch(url):
    result = subprocess.run(["curl", "-sSfL", "--compressed", "--max-time", "60", url], capture_output=True)
    if result.returncode:
        raise SystemExit(f"Could not download {url}: {result.stderr.decode().strip()}")
    return result.stdout


def rows(data):
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))


def country(code):
    return ALIASES.get(code, code)


def sector_adoption(data):
    """Mean share of US firms using AI over the latest survey cycles, by sector."""
    sheet = openpyxl.load_workbook(io.BytesIO(data), read_only=True).worksheets[0]
    lines = sheet.iter_rows(values_only=True)
    header = next(lines)
    found = {}
    for line in lines:
        # Question 7: did this business use AI in any business function in the last two weeks?
        if line[1] == 7 and line[4] == "Yes":
            # "S" marks values the Census Bureau suppressed, so look further back for enough cycles.
            values = [float(v[:-1]) for v in line[5 : 5 + CENSUS_CYCLES * 4] if isinstance(v, str) and v.endswith("%")]
            found[str(line[0])] = values[:CENSUS_CYCLES]
    missing = [code for codes in NAICS.values() for code in codes if not found.get(code)]
    if missing:
        raise SystemExit(f"Census file has no values for sectors {missing}")
    averages = {code: sum(values) / len(values) for code, values in found.items() if values}
    result = {name: round(sum(averages[c] for c in codes) / len(codes), 1) for name, codes in NAICS.items()}
    return result, str(header[5])


def ibge_series(data):
    """{category id or None: {state: [value, year]}}"""
    result = {}
    for block in json.loads(data)[0]["resultados"]:
        # The last classification is the one queried by category.
        category = next(iter(block["classificacoes"][-1]["categoria"])) if block["classificacoes"] else None
        for series in block["series"]:
            (period, value), = series["serie"].items()
            if re.fullmatch(r"-?[\d.]+", value):
                result.setdefault(category, {})[STATES[series["localidade"]["id"]]] = [float(value), int(period[:4])]
    return result


def brazil_states(raw):
    gdp = ibge_series(raw["uf_gdp"])[None]
    year = gdp["SP"][1]
    # IBGE skips some years of population estimates (2022 and 2023), so take the next one available.
    published = [int(period["id"]) for period in json.loads(fetch(IBGE + "agregados/6579/periodos"))]
    population = ibge_series(fetch(ibge(6579, 9324, period=min(y for y in published if y >= year))))[None]
    national = sum(value for value, _ in gdp.values()) / sum(value for value, _ in population.values())
    schooling = next(iter(ibge_series(raw["uf_schooling"]).values()))
    internet = next(iter(ibge_series(raw["uf_internet"]).values()))
    unemployment = ibge_series(raw["uf_unemployment"])[None]
    jobs = ibge_series(raw["uf_jobs"])
    formal = ibge_series(raw["uf_formal_jobs"])

    result = {}
    for uf in STATES.values():
        def job(key):
            return jobs[str(PNAD[key])][uf][0]

        def split(letter, group):
            """Splits a survey group by the business register's shares: the survey does not publish J, K and Q alone."""
            registered = {c: formal.get(str(CNAE[c]), {}).get(uf, [0])[0] for c in group}
            return registered[letter] / sum(registered.values())

        total = job("total")
        thousands = {
            "technology": job("J-N") * split("J", "JKLMN"),
            "finance": job("J-N") * split("K", "JKLMN"),
            "manufacturing": job("C"),
            "healthcare": job("O-Q") * split("Q", "OPQ"),
            "agriculture": job("A") + job("H"),
        }
        result[uf] = {
            # GDP per person relative to Brazil's average.
            "gdpRelative": [round(gdp[uf][0] / population[uf][0] / national, 3), year],
            "employmentThousands": [total, jobs[str(PNAD["total"])][uf][1]],
            "workforceShare": [{k: round(100 * v / total, 2) for k, v in thousands.items()}, jobs[str(PNAD["total"])][uf][1]],
            "meanYearsOfSchooling": schooling[uf],
            "internetUse": internet[uf],
            "unemployment": unemployment[uf],
        }
    return result


def state_shapes(data):
    shapes = json.loads(data)
    for shape in shapes["features"]:
        shape["id"] = "BR-" + STATES[shape["properties"]["codarea"]]
        shape["properties"] = {}
        geometry = shape["geometry"]
        polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
        for polygon in polygons:
            for i, ring in enumerate(polygon):
                area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))
                # d3-geo needs clockwise outer rings (negative area) and counterclockwise holes.
                if (area > 0) == (i == 0):
                    ring.reverse()
    return {"type": "FeatureCollection", "features": shapes["features"]}


def main():
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        raw = dict(zip(URLS, pool.map(fetch, URLS.values())))

    data = {}

    def put(code, field, value, year):
        data.setdefault(country(code), {})[field] = [value, int(year)]

    this_year = datetime.date.today().year
    for code, series in json.loads(raw["gdp_fallback"])["values"]["NGDPDPC"].items():
        past = [y for y in series if int(y) < this_year and series[y]]
        if past:
            put(code, "gdpPerCapitaUsd", round(series[max(past)]), max(past))
            data[country(code)]["gdpFromImf"] = True
    for field in WORLD_BANK:
        for row in json.loads(raw[field])[1]:
            if row["countryiso3code"] and row["value"] is not None:
                put(row["countryiso3code"], field, round(row["value"], 0 if field == "gdpPerCapitaUsd" else 1), row["date"])
                if field == "gdpPerCapitaUsd":
                    data[country(row["countryiso3code"])].pop("gdpFromImf", None)
    for code, series in json.loads(raw["aiReadiness"])["values"]["AI_PI"].items():
        put(code, "aiReadiness", round(100 * series[max(series)], 1), max(series))
    for row in sorted(rows(raw["schooling"]), key=lambda row: int(row["Year"])):
        value = list(row.values())[3]
        if row["Code"] and value:
            put(row["Code"], "meanYearsOfSchooling", round(float(value), 1), row["Year"])

    jobs = {}
    for row in rows(raw["employment"]):
        if row["obs_value"]:
            jobs.setdefault(country(row["ref_area"]), {})[row["classif1"]] = float(row["obs_value"])
    for code, work in jobs.items():
        total = work.get("ECO_ISIC4_TOTAL")
        if total and all(f"ECO_ISIC4_{letter}" in work for letters in ISIC.values() for letter in letters):
            put(code, "employmentThousands", round(total, 1), 2025)
            shares = {k: round(100 * sum(work[f"ECO_ISIC4_{c}"] for c in v) / total, 2) for k, v in ISIC.items()}
            put(code, "workforceShare", shares, 2025)

    column = "Estimated share of working-age adults who use generative AI"
    dates = sorted({row["Day"] for row in rows(raw["adoption"])})
    for row in rows(raw["adoption"]):
        if row["Code"] and row[column]:
            series = data.setdefault(country(row["Code"]), {}).setdefault("aiAdoption", [None] * len(dates))
            series[dates.index(row["Day"])] = float(row[column])

    exposure = {row["occ_code"]: row for row in rows(raw["ai_exposure"])}
    robots = {row["onetsoc_code"]: row for row in rows(raw["robot_exposure"])}
    occupations = {}
    for code in OCCUPATIONS["ai_exposure"]:
        occupations[code] = {"title": exposure[code]["title"], "aiExposurePercent": round(100 * float(exposure[code]["observed_exposure"]), 1)}
    for code in OCCUPATIONS["robot_exposure"]:
        row = robots[code + ".00"]
        occupations[code] = {"title": row["occupation_title"], "robotExposureIndex": round(float(row["robot_exposure_index"]), 2)}
    task_exposure = {}
    for sector, groups in SOC_GROUPS.items():
        values = [float(row["observed_exposure"]) for code, row in exposure.items() if code[:2] in groups]
        task_exposure[sector] = round(100 * sum(values) / len(values), 1)

    sectors, cycle = sector_adoption(raw["sectors"])
    fields = [*WORLD_BANK, "aiReadiness", "meanYearsOfSchooling", "employmentThousands", "workforceShare", "aiAdoption"]
    codes = re.findall(r"\['([A-Z]{3})', '\d{3}'", (ROOT / "src/data/countryStructure.ts").read_text())
    countries = {code: {field: data.get(code, {}).get(field) for field in fields} for code in codes}
    for code in codes:
        if data.get(code, {}).get("gdpFromImf"):
            countries[code]["gdpFromImf"] = True
    states = brazil_states(raw)

    def table(items):
        return "{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in items.items()) + "\n }"

    (ROOT / "src/data/sources.json").write_text(
        "{\n"
        f' "retrieved": "{datetime.date.today().isoformat()}",\n'
        f' "adoptionDates": {json.dumps(dates)},\n'
        f' "censusCycle": "{cycle}",\n'
        f' "sectorAdoptionPercent": {json.dumps(sectors)},\n'
        f' "taskExposurePercent": {json.dumps(task_exposure)},\n'
        f' "occupations": {table(occupations)},\n'
        f' "brazilStates": {table(states)},\n'
        f' "countries": {table(countries)}\n'
        "}\n"
    )
    (ROOT / "src/data/brazilStates.json").write_text(json.dumps(state_shapes(raw["uf_shapes"])) + "\n")

    print("adoption", dates, "| sectors", sectors, cycle, "| exposure", task_exposure)
    for field in fields:
        gaps = [code for code in codes if countries[code][field] is None]
        print(f"{field}: {len(codes) - len(gaps)} of {len(codes)}, missing {' '.join(gaps[:12])}")
    print("SP", states["SP"], "\nPI", states["PI"])


if __name__ == "__main__":
    main()
