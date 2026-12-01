export type GovernmentCategory =
  | 'Ministry'
  | 'City / Local Government'
  | 'Sub-County / Town Council'
  | 'Learning Institution / University'
  | 'Government Hospital / Health Facility'
  | 'Agency / Authority'
  | 'Constitutional / Department'
  | 'Public Institution / University'; // Retained for backwards-compatibility

export interface GovernmentEntityRule {
  id: string;
  name: string;
  category: GovernmentCategory;
  pattern?: string;
  tin?: string;
}

export const APPROVED_GOVERNMENT_ENTITIES: GovernmentEntityRule[] = [
  // =========================================================================
  // 1. LEARNING INSTITUTIONS & UNIVERSITIES
  // (Public Universities, Degree Institutes, National Colleges, Technical Colleges, Vocational Centres & National Schools)
  // =========================================================================
  { id: 'gov-edu-01', name: 'Makerere University', category: 'Learning Institution / University', tin: '1000080008' },
  { id: 'gov-edu-02', name: 'Kyambogo University', category: 'Learning Institution / University', tin: '1000080009' },
  { id: 'gov-edu-03', name: 'Mbarara University of Science & Technology', category: 'Learning Institution / University', tin: '1000080010' },
  { id: 'gov-edu-04', name: 'Gulu University', category: 'Learning Institution / University', tin: '1000080011' },
  { id: 'gov-edu-05', name: 'Busitema University', category: 'Learning Institution / University', tin: '1000080012' },
  { id: 'gov-edu-06', name: 'Muni University', category: 'Learning Institution / University', tin: '1000080013' },
  { id: 'gov-edu-07', name: 'Kabale University', category: 'Learning Institution / University', tin: '1000080014' },
  { id: 'gov-edu-08', name: 'Lira University', category: 'Learning Institution / University', tin: '1000080015' },
  { id: 'gov-edu-09', name: 'Soroti University', category: 'Learning Institution / University', tin: '1000080016' },
  { id: 'gov-edu-10', name: 'Mountains of the Moon University', category: 'Learning Institution / University', tin: '1000080017' },
  { id: 'gov-edu-11', name: 'Uganda Management Institute', category: 'Learning Institution / University', tin: '1000080018' },
  { id: 'gov-edu-12', name: 'Makerere University Business School', category: 'Learning Institution / University', tin: '1000080019' },
  { id: 'gov-edu-13', name: 'Law Development Centre', category: 'Learning Institution / University', tin: '1000080020' },
  { id: 'gov-edu-14', name: 'Uganda Petroleum Institute Kigumba', category: 'Learning Institution / University', tin: '1000080021' },
  { id: 'gov-edu-15', name: 'Uganda Institute of Information and Communications Technology', category: 'Learning Institution / University', tin: '1000080022' },
  { id: 'gov-edu-16', name: 'Nakawa Vocational Training Institute', category: 'Learning Institution / University', tin: '1000080023' },
  { id: 'gov-edu-17', name: 'Bukalasa Agricultural College', category: 'Learning Institution / University' },
  { id: 'gov-edu-18', name: 'Fisheries Training Institute Entebbe', category: 'Learning Institution / University' },
  { id: 'gov-edu-19', name: 'Uganda Wildlife Research & Training Institute', category: 'Learning Institution / University' },
  { id: 'gov-edu-20', name: 'National Meteorological Training School Entebbe', category: 'Learning Institution / University' },
  { id: 'gov-edu-21', name: 'Uganda Cooperative College Kigumba', category: 'Learning Institution / University' },
  { id: 'gov-edu-22', name: 'Tororo Cooperative College', category: 'Learning Institution / University' },
  { id: 'gov-edu-23', name: 'Institute of Survey and Land Management Entebbe', category: 'Learning Institution / University' },
  { id: 'gov-edu-24', name: 'National Teachers College Mubende', category: 'Learning Institution / University' },
  { id: 'gov-edu-25', name: 'National Teachers College Unyama', category: 'Learning Institution / University' },
  { id: 'gov-edu-26', name: 'National Teachers College Kabale', category: 'Learning Institution / University' },
  { id: 'gov-edu-27', name: 'National Teachers College Kaliro', category: 'Learning Institution / University' },
  { id: 'gov-edu-28', name: 'National Teachers College Muni', category: 'Learning Institution / University' },
  { id: 'gov-edu-29', name: 'Uganda Technical College Kichwamba', category: 'Learning Institution / University' },
  { id: 'gov-edu-30', name: 'Uganda Technical College Elgon', category: 'Learning Institution / University' },
  { id: 'gov-edu-31', name: 'Uganda Technical College Lira', category: 'Learning Institution / University' },
  { id: 'gov-edu-32', name: 'Uganda Technical College Bushenyi', category: 'Learning Institution / University' },
  { id: 'gov-edu-33', name: 'Uganda Technical College Kyema', category: 'Learning Institution / University' },
  { id: 'gov-edu-34', name: 'Uganda College of Commerce Aduku', category: 'Learning Institution / University' },
  { id: 'gov-edu-35', name: 'Uganda College of Commerce Tororo', category: 'Learning Institution / University' },
  { id: 'gov-edu-36', name: 'Uganda College of Commerce Kabale', category: 'Learning Institution / University' },
  { id: 'gov-edu-37', name: 'Uganda College of Commerce Pakwach', category: 'Learning Institution / University' },
  { id: 'gov-edu-38', name: "King's College Budo", category: 'Learning Institution / University' },
  { id: 'gov-edu-39', name: 'Gayaza High School', category: 'Learning Institution / University' },
  { id: 'gov-edu-40', name: 'Mengo Senior School', category: 'Learning Institution / University' },
  { id: 'gov-edu-41', name: "St. Mary's College Kisubi", category: 'Learning Institution / University' },
  { id: 'gov-edu-42', name: 'Namilyango College', category: 'Learning Institution / University' },
  { id: 'gov-edu-43', name: 'Makerere College School', category: 'Learning Institution / University' },
  { id: 'gov-edu-44', name: 'Ntare School', category: 'Learning Institution / University' },
  { id: 'gov-edu-45', name: 'Maryhill High School', category: 'Learning Institution / University' },
  { id: 'gov-edu-46', name: 'Kololo Senior Secondary School', category: 'Learning Institution / University' },
  { id: 'gov-edu-47', name: 'Kibuli Secondary School', category: 'Learning Institution / University' },
  { id: 'gov-edu-48', name: 'Jinja College', category: 'Learning Institution / University' },
  { id: 'gov-edu-49', name: 'Tororo Girls School', category: 'Learning Institution / University' },
  { id: 'gov-edu-50', name: 'Bweranyangi Girls Senior Secondary School', category: 'Learning Institution / University' },
  { id: 'gov-edu-51', name: 'Teso College Aloet', category: 'Learning Institution / University' },
  { id: 'gov-edu-52', name: 'Sir Samuel Baker School', category: 'Learning Institution / University' },
  { id: 'gov-edu-53', name: 'Kigezi High School', category: 'Learning Institution / University' },
  { id: 'gov-edu-54', name: 'Kitante Hill School', category: 'Learning Institution / University' },
  { id: 'gov-edu-55', name: 'Wanyange Girls School', category: 'Learning Institution / University' },
  { id: 'gov-edu-56', name: 'Kyambogo College School', category: 'Learning Institution / University' },

  // =========================================================================
  // 2. GOVERNMENT HOSPITALS & HEALTH FACILITIES
  // (National Referral Hospitals, Specialized Institutes, Regional Referrals, District General Hospitals & Health Centre IVs)
  // =========================================================================
  { id: 'gov-hosp-01', name: 'Mulago National Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090001' },
  { id: 'gov-hosp-02', name: 'Butabika National Referral Mental Hospital', category: 'Government Hospital / Health Facility', tin: '1000090002' },
  { id: 'gov-hosp-03', name: 'Kawempe National Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090003' },
  { id: 'gov-hosp-04', name: 'Kiruddu National Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090004' },
  { id: 'gov-hosp-05', name: 'China-Uganda Friendship Hospital Naguru', category: 'Government Hospital / Health Facility', tin: '1000090005' },
  { id: 'gov-hosp-06', name: 'Naguru General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-07', name: 'Entebbe Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090007' },
  { id: 'gov-hosp-08', name: 'Uganda Heart Institute', category: 'Government Hospital / Health Facility', tin: '1000090008' },
  { id: 'gov-hosp-09', name: 'Uganda Cancer Institute', category: 'Government Hospital / Health Facility', tin: '1000090009' },
  { id: 'gov-hosp-10', name: 'Uganda Blood Transfusion Service', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-11', name: 'Uganda Virus Research Institute', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-12', name: 'Mbarara Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090012' },
  { id: 'gov-hosp-13', name: 'Jinja Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090013' },
  { id: 'gov-hosp-14', name: 'Gulu Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090014' },
  { id: 'gov-hosp-15', name: 'Mbale Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090015' },
  { id: 'gov-hosp-16', name: 'Soroti Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090016' },
  { id: 'gov-hosp-17', name: 'Moroto Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090017' },
  { id: 'gov-hosp-18', name: 'Lira Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090018' },
  { id: 'gov-hosp-19', name: 'Arua Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090019' },
  { id: 'gov-hosp-20', name: 'Fort Portal Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090020' },
  { id: 'gov-hosp-21', name: 'Hoima Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090021' },
  { id: 'gov-hosp-22', name: 'Kabale Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090022' },
  { id: 'gov-hosp-23', name: 'Masaka Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090023' },
  { id: 'gov-hosp-24', name: 'Mubende Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090024' },
  { id: 'gov-hosp-25', name: 'Kayunga Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090025' },
  { id: 'gov-hosp-26', name: 'Yumbe Regional Referral Hospital', category: 'Government Hospital / Health Facility', tin: '1000090026' },
  { id: 'gov-hosp-27', name: 'Kawolo General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-28', name: 'Kitgum General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-29', name: 'Nebbi General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-30', name: 'Itojo General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-31', name: 'Kiryandongo General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-32', name: 'Nakaseke General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-33', name: 'Bundibugyo General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-34', name: 'Apac General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-35', name: 'Pallisa General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-36', name: 'Tororo General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-37', name: 'Iganga General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-38', name: 'Masindi General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-39', name: 'Lyantonde General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-40', name: 'Bwera General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-41', name: 'Kisoro General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-42', name: 'Kambuga General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-43', name: 'Moyo General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-44', name: 'Kaabong General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-45', name: 'Abim General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-46', name: 'Kapchorwa General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-47', name: 'Katakwi General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-48', name: 'Atutur General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-49', name: 'Adjumani General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-50', name: 'Busolwe General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-51', name: 'Bugiri General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-52', name: 'Anaka General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-53', name: 'Kagadi General Hospital', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-54', name: 'Kasangati Health Centre IV', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-55', name: 'Kisenyi Health Centre IV', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-56', name: 'Mukono Health Centre IV', category: 'Government Hospital / Health Facility' },
  { id: 'gov-hosp-57', name: 'Buwenge Health Centre IV', category: 'Government Hospital / Health Facility' },

  // =========================================================================
  // 3. SUB-COUNTIES, TOWN COUNCILS & MUNICIPAL DIVISIONS
  // (Local Government Sub-County Administrations across Central, Western, Eastern & Northern Uganda)
  // =========================================================================
  // Central Region Sub-Counties & Councils
  { id: 'gov-sub-01', name: 'Kasangati Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-02', name: 'Nangabo Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-03', name: 'Kajjansi Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-04', name: 'Katabi Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-05', name: 'Katabi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-06', name: 'Nabweru Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-07', name: 'Makindye Ssabagabo Municipal Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-08', name: 'Wakiso Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-09', name: 'Wakiso Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-10', name: 'Ssisa Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-11', name: 'Kakiri Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-12', name: 'Mende Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-13', name: 'Masuliita Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-14', name: 'Goma Division Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-15', name: 'Mukono Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-16', name: 'Nama Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-17', name: 'Kyampisi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-18', name: 'Kimenyedde Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-19', name: 'Nakisunga Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-20', name: 'Ntenjeru Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-21', name: 'Busiika Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-22', name: 'Luweero Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-23', name: 'Luweero Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-24', name: 'Wobulenzi Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-25', name: 'Katikamu Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-26', name: 'Kalagala Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-27', name: 'Zirobwe Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-28', name: 'Bamunanika Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-29', name: 'Buikwe Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-30', name: 'Lugazi Municipal Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-31', name: 'Njeru Municipal Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-32', name: 'Najjembe Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-33', name: 'Kayunga Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-34', name: 'Busaana Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-35', name: 'Galiraya Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-36', name: 'Kangulumira Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-37', name: 'Mityana Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-38', name: 'Busimbi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-39', name: 'Malangala Sub County Local Government', category: 'Sub-County / Town Council' },

  // Western Region Sub-Counties & Councils
  { id: 'gov-sub-40', name: 'Bwera Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-41', name: 'Maliba Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-42', name: 'Muhokya Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-43', name: 'Kitholhu Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-44', name: 'Karambi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-45', name: 'Kichwamba Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-46', name: 'Rwimi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-47', name: 'Kyegegwa Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-48', name: 'Kyegegwa Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-49', name: 'Kyangwali Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-50', name: 'Buseruka Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-51', name: 'Kiziranfumbi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-52', name: 'Bugambe Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-53', name: 'Nyakishenyi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-54', name: 'Bwambara Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-55', name: 'Ruhinda Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-56', name: 'Bubaare Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-57', name: 'Kamwezi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-58', name: 'Maziba Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-59', name: 'Rubaya Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-60', name: 'Rugando Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-61', name: 'Mwizi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-62', name: 'Ndaija Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-63', name: 'Bwizibwera Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-64', name: 'Kashari Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-65', name: 'Kitagwenda Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-66', name: 'Mahyoro Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-67', name: 'Ibanda Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-68', name: 'Ishaka Division Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-69', name: 'Bushenyi-Ishaka Municipal Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-70', name: 'Rukungiri Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-71', name: 'Kebisoni Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-72', name: 'Nyakagyeme Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-73', name: 'Kanungu Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-74', name: 'Kihihi Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-75', name: 'Kisoro Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-76', name: 'Nyakabande Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-77', name: 'Bundibugyo Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-78', name: 'Bubukwanga Sub County Local Government', category: 'Sub-County / Town Council' },

  // Eastern Region Sub-Counties & Councils
  { id: 'gov-sub-79', name: 'Mafubira Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-80', name: 'Budondo Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-81', name: 'Buwenge Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-82', name: 'Kakira Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-83', name: 'Bugembe Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-84', name: 'Bujjagali Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-85', name: 'Nakaloke Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-86', name: 'Bungokho Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-87', name: 'Busiu Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-88', name: 'Bududa Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-89', name: 'Bushika Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-90', name: 'Malaba Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-91', name: 'Osukuru Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-92', name: 'Merikit Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-93', name: 'Rubongi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-94', name: 'Nagongera Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-95', name: 'Iganga Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-96', name: 'Nawanyago Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-97', name: 'Buyengo Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-98', name: 'Kamuli Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-99', name: 'Namasagali Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-100', name: 'Bugiri Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-101', name: 'Kumi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-102', name: 'Mukura Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-103', name: 'Soroti Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-104', name: 'Gweri Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-105', name: 'Arapai Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-106', name: 'Kapchorwa Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-107', name: 'Kween Sub County Local Government', category: 'Sub-County / Town Council' },

  // Northern Region Sub-Counties & Councils
  { id: 'gov-sub-108', name: 'Paicho Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-109', name: 'Bungatira Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-110', name: 'Awach Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-111', name: 'Unyama Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-112', name: 'Alero Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-113', name: 'Purongo Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-114', name: 'Anaka Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-115', name: 'Adekokwok Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-116', name: 'Barr Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-117', name: 'Amach Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-118', name: 'Oyam Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-119', name: 'Kamdini Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-120', name: 'Minakulu Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-121', name: 'Kitgum Matidi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-122', name: 'Mucwini Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-123', name: 'Pabbo Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-124', name: 'Lamogi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-125', name: 'Ayivuni Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-126', name: 'Pajulu Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-127', name: 'Dadamu Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-128', name: 'Vurra Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-129', name: 'Koboko Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-130', name: 'Yumbe Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-131', name: 'Moyo Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-132', name: 'Nebbi Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-133', name: 'Paidha Town Council', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-134', name: 'Kotido Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-135', name: 'Moroto Sub County Local Government', category: 'Sub-County / Town Council' },
  { id: 'gov-sub-136', name: 'Rupa Sub County Local Government', category: 'Sub-County / Town Council' },

  // =========================================================================
  // 4. CITIES & DISTRICT LOCAL GOVERNMENTS
  // =========================================================================
  { id: 'gov-city-01', name: 'Kampala Capital City Authority', category: 'City / Local Government', tin: '1000010001' },
  { id: 'gov-city-02', name: 'Mbarara City', category: 'City / Local Government', tin: '1000020002' },
  { id: 'gov-city-03', name: 'Mbarara City Council', category: 'City / Local Government' },
  { id: 'gov-city-04', name: 'Jinja City', category: 'City / Local Government' },
  { id: 'gov-city-05', name: 'Jinja City Council', category: 'City / Local Government' },
  { id: 'gov-city-06', name: 'Gulu City', category: 'City / Local Government' },
  { id: 'gov-city-07', name: 'Gulu City Council', category: 'City / Local Government' },
  { id: 'gov-city-08', name: 'Mbale City', category: 'City / Local Government' },
  { id: 'gov-city-09', name: 'Mbale City Council', category: 'City / Local Government' },
  { id: 'gov-city-10', name: 'Masaka City', category: 'City / Local Government' },
  { id: 'gov-city-11', name: 'Masaka City Council', category: 'City / Local Government' },
  { id: 'gov-city-12', name: 'Arua City', category: 'City / Local Government' },
  { id: 'gov-city-13', name: 'Arua City Council', category: 'City / Local Government' },
  { id: 'gov-city-14', name: 'Fort Portal City', category: 'City / Local Government' },
  { id: 'gov-city-15', name: 'Fort Portal City Council', category: 'City / Local Government' },
  { id: 'gov-city-16', name: 'Lira City', category: 'City / Local Government' },
  { id: 'gov-city-17', name: 'Lira City Council', category: 'City / Local Government' },
  { id: 'gov-city-18', name: 'Soroti City', category: 'City / Local Government' },
  { id: 'gov-city-19', name: 'Soroti City Council', category: 'City / Local Government' },
  { id: 'gov-city-20', name: 'Hoima City', category: 'City / Local Government' },
  { id: 'gov-city-21', name: 'Hoima City Council', category: 'City / Local Government' },
  { id: 'gov-city-22', name: 'Entebbe Municipal Council', category: 'City / Local Government' },
  { id: 'gov-city-23', name: 'Wakiso District Local Government', category: 'City / Local Government', tin: '1000030003' },
  { id: 'gov-city-24', name: 'Mukono District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-25', name: 'Mbarara District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-26', name: 'Gulu District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-27', name: 'Jinja District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-28', name: 'Kabale District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-29', name: 'Kasese District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-30', name: 'Tororo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-31', name: 'Arua District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-32', name: 'Lira District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-33', name: 'Mbale District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-34', name: 'Masaka District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-35', name: 'Hoima District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-36', name: 'Soroti District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-37', name: 'Luweero District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-38', name: 'Bushenyi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-39', name: 'Rukungiri District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-40', name: 'Ntungamo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-41', name: 'Kanungu District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-42', name: 'Kisoro District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-43', name: 'Ibanda District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-44', name: 'Kabarole District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-45', name: 'Kyenjojo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-46', name: 'Kyegegwa District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-47', name: 'Bundibugyo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-48', name: 'Kamwenge District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-49', name: 'Kitagwenda District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-50', name: 'Kibaale District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-51', name: 'Kagadi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-52', name: 'Kakumiro District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-53', name: 'Kikuube District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-54', name: 'Masindi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-55', name: 'Buliisa District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-56', name: 'Kiryandongo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-57', name: 'Mityana District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-58', name: 'Mubende District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-59', name: 'Kassanda District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-60', name: 'Gomba District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-61', name: 'Mpigi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-62', name: 'Butambala District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-63', name: 'Kalungu District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-64', name: 'Bukomansimbi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-65', name: 'Lwengo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-66', name: 'Lyantonde District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-67', name: 'Sembabule District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-68', name: 'Rakai District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-69', name: 'Kyotera District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-70', name: 'Kalangala District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-71', name: 'Kayunga District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-72', name: 'Buikwe District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-73', name: 'Buvuma District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-74', name: 'Nakasongola District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-75', name: 'Nakaseke District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-76', name: 'Iganga District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-77', name: 'Kamuli District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-78', name: 'Buyende District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-79', name: 'Kaliro District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-80', name: 'Luuka District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-81', name: 'Mayuge District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-82', name: 'Bugiri District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-83', name: 'Namutumba District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-84', name: 'Namayingo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-85', name: 'Busia District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-86', name: 'Butaleja District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-87', name: 'Pallisa District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-88', name: 'Butebo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-89', name: 'Kibuku District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-90', name: 'Budaka District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-91', name: 'Manafwa District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-92', name: 'Bududa District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-93', name: 'Namisindwa District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-94', name: 'Sironko District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-95', name: 'Bulambuli District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-96', name: 'Kapchorwa District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-97', name: 'Kween District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-98', name: 'Bukwo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-99', name: 'Kumi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-100', name: 'Ngora District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-101', name: 'Bukedea District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-102', name: 'Serere District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-103', name: 'Kaberamaido District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-104', name: 'Kalaki District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-105', name: 'Amuria District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-106', name: 'Kapelebyong District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-107', name: 'Katakwi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-108', name: 'Moroto District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-109', name: 'Napak District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-110', name: 'Nakapiripirit District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-111', name: 'Nabilatuk District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-112', name: 'Amudat District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-113', name: 'Kotido District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-114', name: 'Kaabong District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-115', name: 'Karenga District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-116', name: 'Abim District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-117', name: 'Kitgum District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-118', name: 'Lamwo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-119', name: 'Pader District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-120', name: 'Agago District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-121', name: 'Omoro District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-122', name: 'Nwoya District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-123', name: 'Amuru District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-124', name: 'Apac District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-125', name: 'Kwania District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-126', name: 'Oyam District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-127', name: 'Kole District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-128', name: 'Dokolo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-129', name: 'Alebtong District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-130', name: 'Otuke District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-131', name: 'Amolatar District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-132', name: 'Nebbi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-133', name: 'Pakwach District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-134', name: 'Zombo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-135', name: 'Madi-Okollo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-136', name: 'Terego District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-137', name: 'Maracha District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-138', name: 'Koboko District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-139', name: 'Yumbe District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-140', name: 'Moyo District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-141', name: 'Obongi District Local Government', category: 'City / Local Government' },
  { id: 'gov-city-142', name: 'Adjumani District Local Government', category: 'City / Local Government' },

  // =========================================================================
  // 5. MINISTRIES & CENTRAL GOVERNMENT ORGANS
  // =========================================================================
  { id: 'gov-min-01', name: 'Ministry of Finance, Planning and Economic Development', category: 'Ministry', tin: '1000040004' },
  { id: 'gov-min-02', name: 'Ministry of Health', category: 'Ministry', tin: '1000050005' },
  { id: 'gov-min-03', name: 'Ministry of Education and Sports', category: 'Ministry', tin: '1000060006' },
  { id: 'gov-min-04', name: 'Ministry of Public Service', category: 'Ministry' },
  { id: 'gov-min-05', name: 'Ministry of Works and Transport', category: 'Ministry' },
  { id: 'gov-min-06', name: 'Ministry of Energy and Mineral Development', category: 'Ministry' },
  { id: 'gov-min-07', name: 'Ministry of Agriculture, Animal Industry and Fisheries', category: 'Ministry' },
  { id: 'gov-min-08', name: 'Ministry of Local Government', category: 'Ministry' },
  { id: 'gov-min-09', name: 'Ministry of Justice and Constitutional Affairs', category: 'Ministry' },
  { id: 'gov-min-10', name: 'Ministry of Gender, Labour and Social Development', category: 'Ministry' },
  { id: 'gov-min-11', name: 'Ministry of Water and Environment', category: 'Ministry' },
  { id: 'gov-min-12', name: 'Ministry of Internal Affairs', category: 'Ministry' },
  { id: 'gov-min-13', name: 'Ministry of Lands, Housing and Urban Development', category: 'Ministry' },
  { id: 'gov-min-14', name: 'Ministry of Information, Communications Technology and National Guidance', category: 'Ministry' },
  { id: 'gov-min-15', name: 'Ministry of Defence and Veteran Affairs', category: 'Ministry' },
  { id: 'gov-min-16', name: 'Ministry of Tourism, Wildlife and Antiquities', category: 'Ministry' },
  { id: 'gov-min-17', name: 'Ministry of Trade, Industry and Cooperatives', category: 'Ministry' },
  { id: 'gov-min-18', name: 'Ministry of Foreign Affairs', category: 'Ministry' },
  { id: 'gov-min-19', name: 'Ministry of East African Community Affairs', category: 'Ministry' },
  { id: 'gov-min-20', name: 'Ministry of Science, Technology and Innovation', category: 'Ministry' },
  { id: 'gov-min-21', name: 'Office of the Prime Minister', category: 'Ministry' },
  { id: 'gov-min-22', name: 'Office of the President', category: 'Ministry' },
  { id: 'gov-min-23', name: 'State House Uganda', category: 'Ministry' },

  // =========================================================================
  // 6. AGENCIES, AUTHORITIES & COMMISSIONS
  // =========================================================================
  { id: 'gov-ag-01', name: 'Uganda Revenue Authority', category: 'Agency / Authority', tin: '1000070007' },
  { id: 'gov-ag-02', name: 'National Social Security Fund', category: 'Agency / Authority' },
  { id: 'gov-ag-03', name: 'Uganda National Roads Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-04', name: 'National Information Technology Authority Uganda', category: 'Agency / Authority' },
  { id: 'gov-ag-05', name: 'Uganda Bureau of Statistics', category: 'Agency / Authority' },
  { id: 'gov-ag-06', name: 'National Environment Management Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-07', name: 'Uganda Communications Commission', category: 'Agency / Authority' },
  { id: 'gov-ag-08', name: 'Uganda Civil Aviation Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-09', name: 'National Medical Stores', category: 'Agency / Authority' },
  { id: 'gov-ag-10', name: 'National Drug Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-11', name: 'Petroleum Authority of Uganda', category: 'Agency / Authority' },
  { id: 'gov-ag-12', name: 'Uganda National Bureau of Standards', category: 'Agency / Authority' },
  { id: 'gov-ag-13', name: 'Uganda Wildlife Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-14', name: 'National Forestry Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-15', name: 'Uganda Coffee Development Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-16', name: 'Dairy Development Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-17', name: 'Cotton Development Organisation', category: 'Agency / Authority' },
  { id: 'gov-ag-18', name: 'Uganda Investment Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-19', name: 'Uganda Tourism Board', category: 'Agency / Authority' },
  { id: 'gov-ag-20', name: 'Electricity Regulatory Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-21', name: 'National Planning Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-22', name: 'Uganda Registration Services Bureau', category: 'Agency / Authority' },
  { id: 'gov-ag-23', name: 'Uganda National Examinations Board', category: 'Agency / Authority' },
  { id: 'gov-ag-24', name: 'National Council for Higher Education', category: 'Agency / Authority' },
  { id: 'gov-ag-25', name: 'National Curriculum Development Centre', category: 'Agency / Authority' },
  { id: 'gov-ag-26', name: 'Insurance Regulatory Authority of Uganda', category: 'Agency / Authority' },
  { id: 'gov-ag-27', name: 'Capital Markets Authority Uganda', category: 'Agency / Authority' },
  { id: 'gov-ag-28', name: 'Uganda Retirement Benefits Regulatory Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-29', name: 'Microfinance Support Centre', category: 'Agency / Authority' },
  { id: 'gov-ag-30', name: 'Financial Intelligence Authority', category: 'Agency / Authority' },
  { id: 'gov-ag-31', name: 'Uganda Printing and Publishing Corporation', category: 'Agency / Authority' },
  { id: 'gov-ag-32', name: 'Uganda Broadcasting Corporation', category: 'Agency / Authority' },
  { id: 'gov-ag-33', name: 'Uganda National Oil Company', category: 'Agency / Authority' },
  { id: 'gov-ag-34', name: 'Uganda Electricity Generation Company Limited', category: 'Agency / Authority' },
  { id: 'gov-ag-35', name: 'Uganda Electricity Transmission Company Limited', category: 'Agency / Authority' },
  { id: 'gov-ag-36', name: 'Uganda Electricity Distribution Company Limited', category: 'Agency / Authority' },
  { id: 'gov-ag-37', name: 'National Water and Sewerage Corporation', category: 'Agency / Authority' },
  { id: 'gov-ag-38', name: 'Uganda Railways Corporation', category: 'Agency / Authority' },
  { id: 'gov-ag-39', name: 'Uganda Post Limited (Posta Uganda)', category: 'Agency / Authority' },
  { id: 'gov-ag-40', name: 'National Housing and Construction Company', category: 'Agency / Authority' },

  // =========================================================================
  // 7. CONSTITUTIONAL BODIES & DEPARTMENTS
  // =========================================================================
  { id: 'gov-const-01', name: 'Parliament of Uganda', category: 'Constitutional / Department' },
  { id: 'gov-const-02', name: 'Judiciary Courts of Judicature', category: 'Constitutional / Department' },
  { id: 'gov-const-03', name: 'Supreme Court of Uganda', category: 'Constitutional / Department' },
  { id: 'gov-const-04', name: 'Court of Appeal of Uganda / Constitutional Court', category: 'Constitutional / Department' },
  { id: 'gov-const-05', name: 'High Court of Uganda', category: 'Constitutional / Department' },
  { id: 'gov-const-06', name: 'Electoral Commission', category: 'Constitutional / Department' },
  { id: 'gov-const-07', name: 'Office of the Auditor General', category: 'Constitutional / Department' },
  { id: 'gov-const-08', name: 'Inspectorate of Government', category: 'Constitutional / Department' },
  { id: 'gov-const-09', name: 'Uganda Human Rights Commission', category: 'Constitutional / Department' },
  { id: 'gov-const-10', name: 'Public Service Commission', category: 'Constitutional / Department' },
  { id: 'gov-const-11', name: 'Education Service Commission', category: 'Constitutional / Department' },
  { id: 'gov-const-12', name: 'Health Service Commission', category: 'Constitutional / Department' },
  { id: 'gov-const-13', name: 'Judicial Service Commission', category: 'Constitutional / Department' },
  { id: 'gov-const-14', name: 'Equal Opportunities Commission', category: 'Constitutional / Department' },
  { id: 'gov-const-15', name: 'Uganda Police Force', category: 'Constitutional / Department' },
  { id: 'gov-const-16', name: 'Uganda Prisons Service', category: 'Constitutional / Department' },
  { id: 'gov-const-17', name: "Uganda Peoples' Defence Forces", category: 'Constitutional / Department' },
  { id: 'gov-const-18', name: 'Directorate of Public Prosecutions', category: 'Constitutional / Department' },
  { id: 'gov-const-19', name: 'National Identification and Registration Authority', category: 'Constitutional / Department' },
  { id: 'gov-const-20', name: 'Uganda National Meteorological Authority', category: 'Constitutional / Department' },
];

/**
 * Structural regex pattern tests for Uganda public entities per Section 5 guidelines.
 * Matches:
 *  - Sub-counties, Town Councils, Divisions, Districts, Cities
 *  - Learning institutions (Universities, NTCs, UTCs, UCCs, Vocational Colleges, National Schools)
 *  - Hospitals (National Referral, Regional Referral, General Hospitals, Health Centre IVs)
 *  - Ministries, Commissions, Authorities & Constitutional Departments
 */
export const GOV_REGEX_PATTERNS: RegExp[] = [
  // Subcounties, Town Councils, Divisions, Districts & Cities
  /\bSub[- ]?County(?:\s+Local\s+Government)?\b/i,
  /\bS\/C(?:\s+Local\s+Government)?\b/i,
  /\bTown\s+Council\b/i,
  /\bDivision\s+Local\s+Government\b/i,
  /\bDistrict\s+Local\s+Government\b/i,
  /\bDLG\b/i,
  /\bCity\s+Council\b/i,
  /\bMunicipal\s+Council\b/i,
  /\bCapital\s+City\s+Authority\b/i,

  // Government Hospitals & Health Facilities
  /\bNational\s+Referral\s+Hospital\b/i,
  /\bRegional\s+Referral\s+Hospital\b/i,
  /\bGeneral\s+Hospital\b/i,
  /\bDistrict\s+Hospital\b/i,
  /\bHealth\s+Cent(?:re|er)\s*(?:IV|III|II|I)?\b/i,
  /\bSpecialized\s+Hospital\b/i,
  /\bUganda\s+(?:Cancer|Heart|Blood\s+Transfusion|Virus\s+Research)\s+Institute\b/i,

  // Learning Institutions & Universities
  /\bPublic\s+University\b/i,
  /\bNational\s+Teachers\s+College\b/i,
  /\b\bNTC\b/i,
  /\bUganda\s+Technical\s+College\b/i,
  /\b\bUTC\b/i,
  /\bUganda\s+College\s+of\s+Commerce\b/i,
  /\b\bUCC\b/i,
  /\bVocational\s+Training\s+(?:Institute|College|Centre|Center)\b/i,
  /\bAgricultural\s+College\b/i,
  /\bLaw\s+Development\s+Centre\b/i,
  /\bUganda\s+Management\s+Institute\b/i,
  /\bUganda\s+Petroleum\s+Institute\b/i,
  /\bSenior\s+Secondary\s+School\b/i,
  /\bNational\s+Secondary\s+School\b/i,
  /\bGovernment\s+(?:College|School|Institute|University)\b/i,

  // Ministries, Agencies, Organs & Commissions
  /\bMinistry\s+of\b/i,
  /\bOffice\s+of\s+the\s+(?:Prime\s+Minister|President|Auditor\s+General)\b/i,
  /\bAuthority\s+of\s+Uganda\b/i,
  /\bUganda\s+National\s+Roads\s+Authority\b/i,
  /\bUganda\s+Revenue\s+Authority\b/i,
  /\bParliament\s+of\s+Uganda\b/i,
  /\bCourts\s+of\s+Judicature\b/i,
  /\bService\s+Commission\b/i,
  /\bInspectorate\s+of\s+Government\b/i,
  /\bUganda\s+Police\s+Force\b/i,
  /\bUganda\s+Prisons\s+Service\b/i,
  /\bUganda\s+Peoples['’]?\s+Defence\s+Forces\b/i,
  /\bNational\s+Medical\s+Stores\b/i,
  /\bNational\s+Drug\s+Authority\b/i,
  /\bNational\s+Social\s+Security\s+Fund\b/i,
];

/**
 * Checks if an employer matches the approved Uganda Government Employer list
 * or approved statutory structural nomenclature.
 */
export function checkIsGovernmentEmployer(employerName: string, employerTin?: string): { 
  isGov: boolean; 
  basis?: string;
  category?: GovernmentCategory;
} {
  if (!employerName) return { isGov: false };

  const cleaned = employerName.trim().toLowerCase();

  // 1. Check exact TIN match if provided
  if (employerTin) {
    const cleanTin = employerTin.trim();
    const tinMatch = APPROVED_GOVERNMENT_ENTITIES.find(e => e.tin && e.tin === cleanTin);
    if (tinMatch) {
      return {
        isGov: true,
        basis: `Approved Reference List: ${tinMatch.name} (TIN: ${tinMatch.tin}) [${tinMatch.category}]`,
        category: tinMatch.category
      };
    }
  }

  // 2. Check approved list exact / substring match
  for (const entity of APPROVED_GOVERNMENT_ENTITIES) {
    const eName = entity.name.toLowerCase();
    if (cleaned === eName || cleaned.includes(eName) || eName.includes(cleaned)) {
      return {
        isGov: true,
        basis: `Approved Reference List: ${entity.name} [${entity.category}]`,
        category: entity.category
      };
    }
  }

  // 3. Check approved structural government patterns
  for (const pattern of GOV_REGEX_PATTERNS) {
    if (pattern.test(employerName)) {
      // Deduce approximate category based on matched pattern
      let inferredCat: GovernmentCategory = 'Agency / Authority';
      if (/Hospital|Health\s+Cent/i.test(employerName)) {
        inferredCat = 'Government Hospital / Health Facility';
      } else if (/Sub[- ]?County|S\/C|Town\s+Council|Division\s+Local/i.test(employerName)) {
        inferredCat = 'Sub-County / Town Council';
      } else if (/University|College|School|Vocational|Teachers/i.test(employerName)) {
        inferredCat = 'Learning Institution / University';
      } else if (/City|District|Municipal/i.test(employerName)) {
        inferredCat = 'City / Local Government';
      } else if (/Ministry/i.test(employerName)) {
        inferredCat = 'Ministry';
      }

      return {
        isGov: true,
        basis: `Approved Statutory Pattern: Matches public-sector nomenclature (${employerName.trim()})`,
        category: inferredCat
      };
    }
  }

  return { isGov: false };
}
