import type { Source } from '../types/govAnalytics.ts';

const worldBank = (title: string, code: string, methodology: string): Source => ({
  publisher: 'World Bank',
  title,
  url: `https://data.worldbank.org/indicator/${code}`,
  methodology,
});
const ibge = (title: string, table: number, methodology: string): Source => ({
  publisher: 'IBGE',
  title,
  url: `https://sidra.ibge.gov.br/tabela/${table}`,
  methodology,
});
const governance = (title: string, code: string) =>
  worldBank(title, code, 'Worldwide Governance Indicators: many expert and household surveys combined into a 0-100 score.');

export const SOURCES = {
  'microsoft-ai-diffusion': {
    publisher: 'Microsoft, via Our World in Data',
    title: 'Share of working-age adults who use generative AI',
    url: 'https://ourworldindata.org/grapher/estimated-share-people-generative-ai',
    methodology:
      'Modelled by Microsoft from anonymized device usage, scaled to people aged 15-64. The Atlas takes the latest value, and the growth between mid-2025 and March 2026 averaged with the median of all countries.',
  },
  'census-btos': {
    publisher: 'US Census Bureau, combined by the Atlas',
    title: 'Business Trends and Outlook Survey: AI use by sector',
    url: 'https://www.census.gov/hfp/btos/data_downloads',
    methodology:
      'No source publishes AI use by sector for every country. The Atlas applies the gaps between US sectors to each country, set so that the job-weighted average equals the adoption level of that country.',
  },
  'wb-gdp': worldBank('GDP per capita, current US$', 'NY.GDP.PCAP.CD', 'National accounts.'),
  'wb-growth': worldBank('GDP growth, annual %', 'NY.GDP.MKTP.KD.ZG', 'National accounts, constant prices.'),
  'wb-unemployment': worldBank('Unemployment, % of labor force', 'SL.UEM.TOTL.ZS', 'ILO modelled estimate.'),
  'wb-gini': worldBank('Gini index', 'SI.POV.GINI', 'Household surveys. 0 is full equality, 100 is full inequality. The latest survey can be several years old.'),
  'wb-internet': worldBank('Individuals using the Internet, % of population', 'IT.NET.USER.ZS', 'ITU, from household surveys and estimates.'),
  'wb-electricity': worldBank('Access to electricity, % of population', 'EG.ELC.ACCS.ZS', 'Household surveys and tracking models.'),
  'wb-effectiveness': governance('Government effectiveness', 'GOV_WGI_GE.SC'),
  'wb-stability': governance('Political stability and absence of violence', 'GOV_WGI_PV.SC'),
  'wb-regulatory': governance('Regulatory quality', 'GOV_WGI_RQ.SC'),
  'imf-weo': {
    publisher: 'IMF',
    title: 'World Economic Outlook: GDP per capita, current prices',
    url: 'https://www.imf.org/external/datamapper/NGDPDPC',
    methodology: 'National accounts and IMF staff estimates. Used where the World Bank has no figure.',
  },
  'imf-aipi': {
    publisher: 'IMF',
    title: 'AI Preparedness Index',
    url: 'https://www.imf.org/external/datamapper/AI_PI',
    methodology: 'Index of digital infrastructure, human capital, innovation and regulation, rescaled to 0-100.',
  },
  'ilo-employment': {
    publisher: 'ILO',
    title: 'Employment by economic activity (ISIC Rev. 4), ILO modelled estimates',
    url: 'https://ilostat.ilo.org/data/',
    methodology: 'Labor force surveys harmonized and completed by ILO models. Sectors: J, K, C, Q, and A plus H.',
  },
  'owid-schooling': {
    publisher: 'Our World in Data',
    title: 'Average years of schooling',
    url: 'https://ourworldindata.org/grapher/average-years-of-schooling',
    methodology: 'Mean years of formal education completed by adults.',
  },
  'ibge-gdp': ibge('Gross domestic product by state', 5938, 'Regional accounts divided by the closest population estimate, as a ratio to the Brazilian average, times Brazil\'s GDP per capita in US$.'),
  'ibge-jobs': ibge('PNAD Continua: employed people by activity', 5434, 'Quarterly household survey, formal and informal work.'),
  'ibge-activity': ibge('PNAD Continua and Central Register of Enterprises (CNAE 2.0)', 9418, 'The survey groups sections J to N and O to Q. The Atlas splits them with the register\'s shares, which cover formal work only.'),
  'ibge-schooling': ibge('Mean years of schooling, age 15 or older', 7126, 'PNAD Continua, annual household survey.'),
  'ibge-internet': ibge('Households using the Internet', 7307, 'PNAD Continua, annual household survey. Counts households, not people.'),
  'ibge-unemployment': ibge('Unemployment rate by state', 4099, 'PNAD Continua, quarterly household survey.'),
  'aei-exposure': {
    publisher: 'Anthropic Economic Index',
    title: 'Observed AI exposure by occupation',
    url: 'https://huggingface.co/datasets/Anthropic/EconomicIndex/tree/main/labor_market_impacts',
    methodology: 'Share of an occupation\'s O*NET tasks seen being done with Claude, 0-100%. US occupations.',
  },
  'aei-robots': {
    publisher: 'Anthropic Economic Index',
    title: 'Robot exposure by occupation',
    url: 'https://huggingface.co/datasets/Anthropic/EconomicIndex/tree/main/robot_exposure',
    methodology: 'How far today\'s robots can do an occupation\'s physical tasks, 0 to 3. Rated by an AI model with web search, not measured.',
  },
  'ai-researchers-survey': {
    publisher: 'Grace et al., Journal of Artificial Intelligence Research (2025)',
    title: 'Thousands of AI Authors on the Future of AI',
    url: 'https://arxiv.org/abs/2401.02843',
    methodology:
      'Survey of 2,778 AI researchers in 2023. Aggregate forecast: 50% chance by 2047 that machines outperform humans at every task, and by 2116 that all jobs are fully automatable.',
  },
  'atlas-estimate': {
    publisher: 'AI Global Impact Atlas',
    title: 'Estimate from comparable countries',
    url: 'https://github.com/favoritedevx/muse-off',
    methodology:
      'No source publishes this figure. It is predicted from GDP per capita, with a line fitted to all countries that do have data, plus the usual gap of the same region. AI adoption is capped at the share of people online.',
  },
  'atlas-national': {
    publisher: 'AI Global Impact Atlas',
    title: 'National figure applied to the state',
    url: 'https://github.com/favoritedevx/muse-off',
    methodology:
      'No source publishes this figure by state. AI adoption is the national level adjusted by the income gap of the state, set so that the states average back to the national figure. Other indicators repeat the national value.',
  },
  'atlas-simulation': {
    publisher: 'AI Global Impact Atlas',
    title: 'Simulation engine',
    url: 'https://github.com/favoritedevx/muse-off',
    methodology:
      'Extends the observed adoption trend along an S-curve. Jobs affected = jobs x adoption x observed task exposure of the sector. Productivity uses the 27% average labor cost saving in Acemoglu (2024). The size of each policy effect is an Atlas assumption, not an empirical result.',
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;
