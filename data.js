/* On Socks Catalogue Data (sourced from assets/on-socks/catalog.json)
 * Default variant index 0 prioritizes White / Ivory colorways when available.
 */
(function (global) {
  'use strict';

  // Swatch definitions matching actual On sock product PNG tones.
  // Single color -> solid circle; 2-3 colors -> clean diagonal split swatch.
  const SWATCHES = {
    'White': ['#F6F6F4'],
    'Black': ['#161618'],
    'Navy': ['#1C2B3F'],
    'Heather Gray': ['#C5C6C3'],
    'White | Ivory': ['#F5F6F4', '#008B4B'],
    'White | Lime': ['#F2F6C5', '#D7EB73'],
    'White | Glacier': ['#F3F4F6', '#A6AAAE'],
    'Black | Eclipse': ['#17181A', '#4A4D52'],
    'Foxglove | Mallow': ['#DFD3DC', '#998FB0'],
    'Ivory | Flame': ['#F0EFE9', '#1246A6', '#FF4D00'],
    'Zinc | Linen': ['#E7ECAA', '#A39393'],
    'Hare | Brume': ['#EDE5C8', '#BBB7A1', '#76675B'],
    'Latte | Zinea': ['#E8DDC8', '#7D202B', '#392226'],
    'Brook | Storm': ['#D1DFDD', '#456775', '#47776F'],
    'White | Neem': ['#F5F6F4', '#008D72'],
    'Cassis | White': ['#6D385E', '#F4F4F4'],
    'Black | Sphinx': ['#171718', '#8B6232'],
  };

  const CATEGORIES = [
    {
      id: 'running',
      ringIndex: 3, // Outer ring (8 styles)
      name: 'Running',
      shortName: 'RUN',
      koreanName: '러닝',
      tagline: 'Lightweight propulsion & blister-free miles',
      speed: 0.045, // rad/s (slow, serene orbit)
      direction: 1,
      products: [
        {
          id: '2UF1001',
          name: 'Elite Run Sock High',
          cut: 'High',
          priceKRW: 49000,
          variants: [
            { sku: '2UF10010924', color: 'White | Ivory', image: 'media/2UF10010924.png' },
            { sku: '2UF10010553', color: 'Black', image: 'media/2UF10010553.png' },
          ],
        },
        {
          id: '2UF1043',
          name: 'Elite Run Sock Mid',
          cut: 'Mid',
          priceKRW: 45000,
          variants: [
            { sku: '2UF10430924', color: 'White | Ivory', image: 'media/2UF10430924.png' },
            { sku: '2UF10430553', color: 'Black', image: 'media/2UF10430553.png' },
          ],
        },
        {
          id: '2UG3024',
          name: 'Elite Run Sock High Hyper',
          cut: 'High',
          priceKRW: 59000,
          variants: [
            { sku: '2UG30242929', color: 'White | Lime', image: 'media/2UG30242929.png' },
          ],
        },
        {
          id: '2UF1004',
          name: 'Performance Run Sock High',
          cut: 'High',
          priceKRW: 39000,
          variants: [
            { sku: '2UF10040813', color: 'White | Glacier', image: 'media/2UF10040813.png' },
            { sku: '2UF10040106', color: 'Black | Eclipse', image: 'media/2UF10040106.png' },
          ],
        },
        {
          id: '2UF1005',
          name: 'Performance Run Sock Mid',
          cut: 'Mid',
          priceKRW: 35000,
          variants: [
            { sku: '2UF10050813', color: 'White | Glacier', image: 'media/2UF10050813.png' },
            { sku: '2UF10050106', color: 'Black | Eclipse', image: 'media/2UF10050106.png' },
          ],
        },
        {
          id: '2UF1006',
          name: 'Performance Run Sock Low',
          cut: 'Low',
          priceKRW: 29000,
          variants: [
            { sku: '2UF10064947', color: 'Foxglove | Mallow', image: 'media/2UF10064947.png' },
            { sku: '2UF10060106', color: 'Black | Eclipse', image: 'media/2UF10060106.png' },
          ],
        },
        {
          id: '2UG1005',
          name: 'Core Run Sock High 2P',
          cut: 'High',
          priceKRW: 55000,
          variants: [
            { sku: '2UG10050069', color: 'White', image: 'media/2UG10050069.png' },
            { sku: '2UG10050553', color: 'Black', image: 'media/2UG10050553.png' },
          ],
        },
        {
          id: '2UF1007',
          name: 'Core Run Sock Mid 2P',
          cut: 'Mid',
          priceKRW: 49000,
          variants: [
            { sku: '2UF10070069', color: 'White', image: 'media/2UF10070069.png' },
            { sku: '2UF10074947', color: 'Foxglove | Mallow', image: 'media/2UF10074947.png' },
            { sku: '2UF10070553', color: 'Black', image: 'media/2UF10070553.png' },
          ],
        },
      ],
    },
    {
      id: 'all-day',
      ringIndex: 2, // 3rd ring from center (4 styles)
      name: 'All-Day',
      shortName: 'ALL-DAY',
      koreanName: '올데이',
      tagline: 'Everyday cloud comfort & graphic packs',
      speed: 0.058,
      direction: -1,
      products: [
        {
          id: '2UF1031',
          name: 'Logo Sock High 3P',
          cut: 'High',
          priceKRW: 39000,
          variants: [
            { sku: '2UF10310069', color: 'White', image: 'media/2UF10310069.png' },
            { sku: '2UF10311732', color: 'Heather Gray', image: 'media/2UF10311732.png' },
            { sku: '2UF10314953', color: 'Hare | Brume', image: 'media/2UF10314953.png' },
            { sku: '2UF10310255', color: 'Navy', image: 'media/2UF10310255.png' },
            { sku: '2UF10310553', color: 'Black', image: 'media/2UF10310553.png' },
          ],
        },
        {
          id: '2UF1052',
          name: 'Logo Sock Mid 3P',
          cut: 'Mid',
          priceKRW: 39000,
          variants: [
            { sku: '2UF10520069', color: 'White', image: 'media/2UF10520069.png' },
            { sku: '2UF10525057', color: 'Brook | Storm', image: 'media/2UF10525057.png' },
            { sku: '2UF10520553', color: 'Black', image: 'media/2UF10520553.png' },
          ],
        },
        {
          id: '2UF1013',
          name: 'Liquid Logo Sock High 2P',
          cut: 'High',
          priceKRW: 39000,
          variants: [
            { sku: '2UF10130849', color: 'Ivory | Flame', image: 'media/2UF10130849.png' },
            { sku: '2UF10134554', color: 'Zinc | Linen', image: 'media/2UF10134554.png' },
          ],
        },
        {
          id: '2UG3041',
          name: 'Logo Sock High 3P',
          badge: 'Limited',
          cut: 'High',
          priceKRW: 49000,
          variants: [
            { sku: '2UG30416206', color: 'Latte | Zinea', image: 'media/2UG30416206.png' },
          ],
        },
      ],
    },
    {
      id: 'trail-outdoor',
      ringIndex: 1, // 2nd ring from center (3 styles)
      name: 'Trail & Outdoor',
      shortName: 'TRAIL',
      koreanName: '트레일',
      tagline: 'Merino warmth & ergonomic terrain support',
      speed: 0.068,
      direction: 1,
      products: [
        {
          id: '2UF3021',
          name: 'Trail Sock High 2P',
          cut: 'High',
          priceKRW: 55000,
          variants: [
            { sku: '2UF30214225', color: 'Black | Sphinx', image: 'media/2UF30214225.png' },
          ],
        },
        {
          id: '2UE3066',
          name: 'Merino Ultra Sock',
          cut: 'Mid',
          priceKRW: 49000,
          variants: [
            { sku: '2UE30660553', color: 'Black', image: 'media/2UE30660553.png' },
          ],
        },
        {
          id: '2UG3069',
          name: 'Merino Sock SHG',
          badge: 'Limited',
          cut: 'High',
          priceKRW: 49000,
          variants: [
            { sku: '2UG30690553', color: 'Black', image: 'media/2UG30690553.png' },
          ],
        },
      ],
    },
    {
      id: 'tennis',
      ringIndex: 0, // Innermost ring (2 styles)
      name: 'Tennis',
      shortName: 'TENNIS',
      koreanName: '테니스',
      tagline: 'Pro-grade court cushioning & lateral stability',
      speed: 0.08,
      direction: -1,
      products: [
        {
          id: '2UF1035',
          name: 'Court Sock Mid',
          cut: 'Mid',
          priceKRW: 45000,
          variants: [
            { sku: '2UF10355294', color: 'White | Neem', image: 'media/2UF10355294.png' },
            { sku: '2UF10355295', color: 'Cassis | White', image: 'media/2UF10355295.png' },
          ],
        },
        {
          id: '2UF1009',
          name: 'Court Sock High',
          cut: 'High',
          priceKRW: 49000,
          variants: [
            { sku: '2UF10095295', color: 'Cassis | White', image: 'media/2UF10095295.png' },
          ],
        },
      ],
    },
  ];

  // Attach swatch colors & formatted price to every variant
  for (const cat of CATEGORIES) {
    for (const prod of cat.products) {
      prod.priceLabel = `₩${prod.priceKRW.toLocaleString('ko-KR')}`;
      for (const v of prod.variants) {
        v.swatch = SWATCHES[v.color] || ['#E5E5E3'];
      }
    }
  }

  global.SOCK_CATALOG = { categories: CATEGORIES, swatches: SWATCHES };
})(window);
