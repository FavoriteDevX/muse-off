/**
 * Country identity only. All figures come from sources.json.
 *
 * Coverage: 193 UN members, 2 observer states (Palestine, Vatican City), plus
 * Taiwan and Kosovo, which the map draws as separate shapes. Inclusion follows
 * the map data and is not a political statement. XKX/383 are the codes commonly
 * used for Kosovo, which has no official ISO entry.
 */
import type { MacroRegion } from '../types/govAnalytics.ts';

export type CountryRow = [iso3: string, isoNumeric: string, name: string];

export const COUNTRY_ROWS: Record<MacroRegion, CountryRow[]> = {
  'North America': [
    ['USA', '840', 'United States'], ['CAN', '124', 'Canada'],
  ],
  'Latin America & Caribbean': [
    ['BRA', '076', 'Brazil'], ['MEX', '484', 'Mexico'], ['ARG', '032', 'Argentina'],
    ['ATG', '028', 'Antigua and Barbuda'], ['BHS', '044', 'Bahamas'], ['BRB', '052', 'Barbados'],
    ['BLZ', '084', 'Belize'], ['BOL', '068', 'Bolivia'], ['CHL', '152', 'Chile'],
    ['COL', '170', 'Colombia'], ['CRI', '188', 'Costa Rica'], ['CUB', '192', 'Cuba'],
    ['DMA', '212', 'Dominica'], ['DOM', '214', 'Dominican Republic'], ['ECU', '218', 'Ecuador'],
    ['SLV', '222', 'El Salvador'], ['GRD', '308', 'Grenada'], ['GTM', '320', 'Guatemala'],
    ['GUY', '328', 'Guyana'], ['HTI', '332', 'Haiti'], ['HND', '340', 'Honduras'],
    ['JAM', '388', 'Jamaica'], ['NIC', '558', 'Nicaragua'], ['PAN', '591', 'Panama'],
    ['PRY', '600', 'Paraguay'], ['PER', '604', 'Peru'], ['KNA', '659', 'Saint Kitts and Nevis'],
    ['LCA', '662', 'Saint Lucia'], ['VCT', '670', 'Saint Vincent and the Grenadines'],
    ['SUR', '740', 'Suriname'], ['TTO', '780', 'Trinidad and Tobago'],
    ['URY', '858', 'Uruguay'], ['VEN', '862', 'Venezuela'],
  ],
  Europe: [
    ['DEU', '276', 'Germany'], ['GBR', '826', 'United Kingdom'], ['FRA', '250', 'France'],
    ['ITA', '380', 'Italy'], ['RUS', '643', 'Russia'], ['ESP', '724', 'Spain'],
    ['NLD', '528', 'Netherlands'], ['CHE', '756', 'Switzerland'], ['POL', '616', 'Poland'],
    ['SWE', '752', 'Sweden'], ['ALB', '008', 'Albania'], ['AND', '020', 'Andorra'],
    ['AUT', '040', 'Austria'], ['BLR', '112', 'Belarus'], ['BEL', '056', 'Belgium'],
    ['BIH', '070', 'Bosnia and Herzegovina'], ['BGR', '100', 'Bulgaria'], ['HRV', '191', 'Croatia'],
    ['CYP', '196', 'Cyprus'], ['CZE', '203', 'Czechia'], ['DNK', '208', 'Denmark'],
    ['EST', '233', 'Estonia'], ['FIN', '246', 'Finland'], ['GRC', '300', 'Greece'],
    ['HUN', '348', 'Hungary'], ['ISL', '352', 'Iceland'], ['IRL', '372', 'Ireland'],
    ['XKX', '383', 'Kosovo'], ['LVA', '428', 'Latvia'], ['LIE', '438', 'Liechtenstein'],
    ['LTU', '440', 'Lithuania'], ['LUX', '442', 'Luxembourg'], ['MLT', '470', 'Malta'],
    ['MDA', '498', 'Moldova'], ['MCO', '492', 'Monaco'], ['MNE', '499', 'Montenegro'],
    ['MKD', '807', 'North Macedonia'], ['NOR', '578', 'Norway'], ['PRT', '620', 'Portugal'],
    ['ROU', '642', 'Romania'], ['SMR', '674', 'San Marino'], ['SRB', '688', 'Serbia'],
    ['SVK', '703', 'Slovakia'], ['SVN', '705', 'Slovenia'], ['UKR', '804', 'Ukraine'],
    ['VAT', '336', 'Vatican City'],
  ],
  'Middle East & North Africa': [
    ['TUR', '792', 'Turkey'], ['SAU', '682', 'Saudi Arabia'], ['DZA', '012', 'Algeria'],
    ['BHR', '048', 'Bahrain'], ['DJI', '262', 'Djibouti'], ['EGY', '818', 'Egypt'],
    ['IRN', '364', 'Iran'], ['IRQ', '368', 'Iraq'], ['ISR', '376', 'Israel'],
    ['JOR', '400', 'Jordan'], ['KWT', '414', 'Kuwait'], ['LBN', '422', 'Lebanon'],
    ['LBY', '434', 'Libya'], ['MAR', '504', 'Morocco'], ['OMN', '512', 'Oman'],
    ['PSE', '275', 'Palestine'], ['QAT', '634', 'Qatar'], ['SYR', '760', 'Syria'],
    ['TUN', '788', 'Tunisia'], ['ARE', '784', 'United Arab Emirates'], ['YEM', '887', 'Yemen'],
  ],
  'Sub-Saharan Africa': [
    ['ZAF', '710', 'South Africa'], ['NGA', '566', 'Nigeria'], ['AGO', '024', 'Angola'],
    ['BEN', '204', 'Benin'], ['BWA', '072', 'Botswana'], ['BFA', '854', 'Burkina Faso'],
    ['BDI', '108', 'Burundi'], ['CPV', '132', 'Cape Verde'], ['CMR', '120', 'Cameroon'],
    ['CAF', '140', 'Central African Republic'], ['TCD', '148', 'Chad'], ['COM', '174', 'Comoros'],
    ['COG', '178', 'Republic of the Congo'], ['COD', '180', 'DR Congo'], ['CIV', '384', "Cote d'Ivoire"],
    ['GNQ', '226', 'Equatorial Guinea'], ['ERI', '232', 'Eritrea'], ['SWZ', '748', 'Eswatini'],
    ['ETH', '231', 'Ethiopia'], ['GAB', '266', 'Gabon'], ['GMB', '270', 'Gambia'],
    ['GHA', '288', 'Ghana'], ['GIN', '324', 'Guinea'], ['GNB', '624', 'Guinea-Bissau'],
    ['KEN', '404', 'Kenya'], ['LSO', '426', 'Lesotho'], ['LBR', '430', 'Liberia'],
    ['MDG', '450', 'Madagascar'], ['MWI', '454', 'Malawi'], ['MLI', '466', 'Mali'],
    ['MRT', '478', 'Mauritania'], ['MUS', '480', 'Mauritius'], ['MOZ', '508', 'Mozambique'],
    ['NAM', '516', 'Namibia'], ['NER', '562', 'Niger'], ['RWA', '646', 'Rwanda'],
    ['STP', '678', 'Sao Tome and Principe'], ['SEN', '686', 'Senegal'], ['SYC', '690', 'Seychelles'],
    ['SLE', '694', 'Sierra Leone'], ['SOM', '706', 'Somalia'], ['SSD', '728', 'South Sudan'],
    ['SDN', '729', 'Sudan'], ['TZA', '834', 'Tanzania'], ['TGO', '768', 'Togo'],
    ['UGA', '800', 'Uganda'], ['ZMB', '894', 'Zambia'], ['ZWE', '716', 'Zimbabwe'],
  ],
  'South & Central Asia': [
    ['IND', '356', 'India'], ['AFG', '004', 'Afghanistan'], ['ARM', '051', 'Armenia'],
    ['AZE', '031', 'Azerbaijan'], ['BGD', '050', 'Bangladesh'], ['BTN', '064', 'Bhutan'],
    ['GEO', '268', 'Georgia'], ['KAZ', '398', 'Kazakhstan'], ['KGZ', '417', 'Kyrgyzstan'],
    ['MDV', '462', 'Maldives'], ['NPL', '524', 'Nepal'], ['PAK', '586', 'Pakistan'],
    ['LKA', '144', 'Sri Lanka'], ['TJK', '762', 'Tajikistan'], ['TKM', '795', 'Turkmenistan'],
    ['UZB', '860', 'Uzbekistan'],
  ],
  'East Asia & Pacific': [
    ['CHN', '156', 'China'], ['JPN', '392', 'Japan'], ['KOR', '410', 'South Korea'],
    ['AUS', '036', 'Australia'], ['IDN', '360', 'Indonesia'], ['BRN', '096', 'Brunei'],
    ['KHM', '116', 'Cambodia'], ['FJI', '242', 'Fiji'], ['KIR', '296', 'Kiribati'],
    ['LAO', '418', 'Laos'], ['MYS', '458', 'Malaysia'], ['MHL', '584', 'Marshall Islands'],
    ['FSM', '583', 'Micronesia'], ['MNG', '496', 'Mongolia'], ['MMR', '104', 'Myanmar'],
    ['NRU', '520', 'Nauru'], ['NZL', '554', 'New Zealand'], ['PRK', '408', 'North Korea'],
    ['PLW', '585', 'Palau'], ['PNG', '598', 'Papua New Guinea'], ['PHL', '608', 'Philippines'],
    ['WSM', '882', 'Samoa'], ['SGP', '702', 'Singapore'], ['SLB', '090', 'Solomon Islands'],
    ['TWN', '158', 'Taiwan'], ['THA', '764', 'Thailand'], ['TLS', '626', 'Timor-Leste'],
    ['TON', '776', 'Tonga'], ['TUV', '798', 'Tuvalu'], ['VUT', '548', 'Vanuatu'],
    ['VNM', '704', 'Vietnam'],
  ],
};
