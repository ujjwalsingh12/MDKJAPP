export const COMPANIES = {
  rajsi: {
    key:          'rajsi',
    label:        'Rajsi Art Jewels',
    storeName:    'Rajsi Art Jewels',
    address:      '381/5A/5D, Meerapur, Prayagraj, Uttar Pradesh 211003',
    phone:        '+91-9519568171',
    email:        'rajsiartjewel@gmail.com',
    gstin:        '09GXHPS8208A1Z9',
    thankYou:     'Thank you for choosing Rajsi!',
    billPrefix:   'RJ',
    accent:       '#b91c3a',   // deep crimson-red
    accentLight:  '#fdf0f2',   // light red tint
    features: {
      showPurity: false,   // imitation jewellery — no purity tracking
    },
    defaults: {
      description: 'Imitation Jewellery / ',
      purity:      null,
    },
  },
  mdkj: {
    key:          'mdkj',
    label:        'MDKJ Jewellers',
    storeName:    'MDKJ Jewellers',
    address:      '<fill in>',
    phone:        '<fill in>',
    email:        '<fill in>',
    gstin:        '<fill in>',
    thankYou:     'Thank you for choosing MDKJ Jewellers!',
    billPrefix:   'MJ',
    accent:       '#c9a227',   // warm gold
    accentLight:  '#fdf8ec',   // light golden tint
    features: {
      showPurity: true,    // real gold — purity (18ct / 22ct / 24ct) required
    },
    defaults: {
      description: '',
      purity:      '18 CT',
    },
  },
};

export const DEFAULT_COMPANY = 'rajsi';
