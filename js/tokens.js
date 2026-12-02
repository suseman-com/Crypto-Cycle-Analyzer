/* ============================================================
   Asset universe — metadata used by the analytical model.
   Prices / supply / concentration are baseline values refreshed
   from public APIs at runtime; see model.js for provenance.
   ============================================================ */
(function () {
  'use strict';

  var C = ['#5AA9FF', '#3BE58B', '#FFB020', '#B98CFF', '#FF6B9D', '#2DD4BF',
           '#FF8A5B', '#9DB2CE', '#E8C766', '#7AA2F7', '#F7768E', '#73DACA'];

  /* cat: L1 · L2 · DeFi · Oracle · AI · Meme · Infra
     beta: cycle amplification vs BTC
     unlock: none | low | med | high  (vesting-overhang shape used by the
             modelled schedule when no provider feed is configured)
     top10/top50: % of circulating supply held by top wallets
     funding: current 8h perp funding rate in %  */
  var RAW = [
    ['BTC', 'Bitcoin', 'บิตคอยน์', 'bitcoin', 'L1', '2013-07', 0.80, 96250, 19.86e6, 19.86e6, 5.2, 14.8, 0.0076, 'none', 0.024],
    ['ETH', 'Ethereum', 'อีเธอเรียม', 'ethereum', 'L1', '2015-08', 0.95, 3180, 120.7e6, 120.7e6, 32.4, 45.6, 0.0091, 'low', 0.038],
    ['SOL', 'Solana', 'โซลานา', 'solana', 'L1', '2020-04', 1.42, 142.5, 512.4e6, 590.2e6, 24.6, 38.2, 0.0128, 'med', 0.045],
    ['BNB', 'BNB', 'บีเอ็นบี', 'binancecoin', 'L1', '2017-07', 0.88, 612, 147.2e6, 200e6, 61.5, 72.3, 0.0068, 'none', 0.021],
    ['XRP', 'XRP', 'เอ็กซ์อาร์พี', 'ripple', 'L1', '2013-08', 1.10, 1.94, 59.6e9, 99.9e9, 53.2, 61.8, 0.0054, 'low', 0.031],
    ['ADA', 'Cardano', 'คาร์ดาโน', 'cardano', 'L1', '2017-10', 1.14, 0.548, 35.9e9, 45e9, 28.4, 41.2, 0.0077, 'low', 0.026],
    ['AVAX', 'Avalanche', 'อะวาแลนช์', 'avalanche-2', 'L1', '2020-09', 1.36, 19.8, 412.6e6, 720e6, 46.8, 58.4, 0.0102, 'high', 0.052],
    ['DOGE', 'Dogecoin', 'โดจคอยน์', 'dogecoin', 'Meme', '2013-12', 1.72, 0.138, 147.8e9, 147.8e9, 44.2, 52.1, 0.0119, 'none', 0.095],
    ['LINK', 'Chainlink', 'เชนลิงก์', 'chainlink', 'Oracle', '2017-09', 1.24, 15.4, 657.3e6, 1e9, 38.6, 51.7, 0.0093, 'med', 0.036],
    ['DOT', 'Polkadot', 'โพลกาดอท', 'polkadot', 'L1', '2020-08', 1.20, 4.12, 1.53e9, 1.68e9, 33.4, 46.9, 0.0086, 'med', 0.029],
    ['ATOM', 'Cosmos', 'คอสมอส', 'cosmos', 'L1', '2019-03', 1.24, 3.86, 391.2e6, 391.2e6, 30.2, 44.1, 0.0079, 'none', 0.024],
    ['NEAR', 'NEAR Protocol', 'เนียร์', 'near', 'L1', '2020-10', 1.40, 2.34, 1.22e9, 1.35e9, 42.5, 55.3, 0.0111, 'high', 0.041],
    ['APT', 'Aptos', 'แอปทอส', 'aptos', 'L1', '2022-10', 1.52, 4.86, 682.4e6, 1.15e9, 58.4, 68.2, 0.0134, 'high', 0.038],
    ['ARB', 'Arbitrum', 'อาร์บิทรัม', 'arbitrum', 'L2', '2023-03', 1.55, 0.412, 4.32e9, 10e9, 55.2, 66.4, 0.0141, 'high', 0.058],
    ['OP', 'Optimism', 'อ็อปทิมิสม์', 'optimism', 'L2', '2022-05', 1.50, 0.784, 1.76e9, 4.29e9, 52.8, 64.1, 0.0127, 'high', 0.043],
    ['TIA', 'Celestia', 'เซเลสเทีย', 'celestia', 'Infra', '2023-10', 1.82, 1.42, 812.6e6, 1.14e9, 49.5, 62.8, 0.0158, 'high', 0.049],
    ['SUI', 'Sui', 'ซุย', 'sui', 'L1', '2023-05', 1.60, 2.18, 3.42e9, 10e9, 56.1, 67.5, 0.0146, 'high', 0.062],
    ['SEI', 'Sei', 'เซย์', 'sei-network', 'L1', '2023-08', 1.68, 0.196, 588.4e6, 10e9, 51.4, 63.9, 0.0139, 'high', 0.034],
    ['INJ', 'Injective', 'อินเจกทีฟ', 'injective-protocol', 'DeFi', '2020-10', 1.54, 9.84, 97.7e6, 100e6, 47.6, 59.2, 0.0148, 'med', 0.032],
    ['RENDER', 'Render', 'เรนเดอร์', 'render-token', 'AI', '2020-06', 1.46, 3.26, 518.3e6, 644.2e6, 41.2, 54.6, 0.0118, 'low', 0.033],
    ['FET', 'Artificial Superintelligence', 'ASI / FET', 'fetch-ai', 'AI', '2019-03', 1.52, 0.512, 2.62e9, 2.63e9, 38.7, 51.4, 0.0124, 'med', 0.047],
    ['WLD', 'Worldcoin', 'เวิลด์คอยน์', 'worldcoin-wld', 'AI', '2023-07', 1.86, 1.04, 1.92e9, 10e9, 62.8, 72.4, 0.0163, 'high', 0.038],
    ['JUP', 'Jupiter', 'จูปิเตอร์', 'jupiter-exchange-solana', 'DeFi', '2024-01', 1.70, 0.428, 3.14e9, 10e9, 48.2, 60.1, 0.0151, 'high', 0.051],
    ['PYTH', 'Pyth Network', 'ไพธ์', 'pyth-network', 'Oracle', '2023-11', 1.74, 0.162, 3.86e9, 10e9, 54.6, 66.2, 0.0142, 'high', 0.036],
    ['ENA', 'Ethena', 'อีเธน่า', 'ethena', 'DeFi', '2024-04', 1.90, 0.286, 3.24e9, 15e9, 57.4, 68.9, 0.0171, 'high', 0.044],
    ['JTO', 'Jito', 'จีโต', 'jito-governance-token', 'DeFi', '2023-12', 1.78, 1.62, 324.6e6, 1e9, 59.2, 69.8, 0.0156, 'high', 0.021],
    ['PEPE', 'Pepe', 'เปเป้', 'pepe', 'Meme', '2023-04', 2.10, 0.0000068, 420.7e12, 420.7e12, 46.8, 55.2, 0.0189, 'none', 0.118],
    ['WIF', 'dogwifhat', 'ดอกwifแฮท', 'dogwifcoin', 'Meme', '2023-11', 2.24, 0.482, 998.9e6, 998.9e6, 52.1, 61.8, 0.0204, 'low', 0.062],
    ['BONK', 'Bonk', 'บองก์', 'bonk', 'Meme', '2022-12', 2.18, 0.0000128, 76.4e12, 76.4e12, 44.5, 53.6, 0.0192, 'none', 0.058],
    ['POL', 'Polygon', 'โพลิกอน', 'matic-network', 'L2', '2019-04', 1.38, 0.218, 10.42e9, 10.42e9, 49.8, 62.3, 0.0121, 'high', 0.039]
  ];

  function fmtPrice(p) {
    if (p >= 1000) return '$' + (p / 1000).toFixed(2) + 'K';
    if (p >= 1) return '$' + p.toFixed(2);
    if (p >= 0.01) return '$' + p.toFixed(4);
    if (p >= 0.0001) return '$' + p.toFixed(6);
    return '$' + p.toFixed(8);
  }

  var TOKENS = RAW.map(function (r, i) {
    var launch = r[5].split('-');
    return {
      sym: r[0],
      name: r[1],
      nameTh: r[2],
      id: r[3],
      cat: r[4],
      launch: r[5],
      launchYear: +launch[0],
      launchMonth: +launch[1],
      beta: r[6],
      price: r[7],
      circ: r[8],
      total: r[9],
      top10: r[10],
      top50: r[11],
      funding: r[12],
      unlock: r[13],
      turnover: r[14],
      color: C[i % C.length],
      mcap: r[7] * r[8],
      displayPrice: fmtPrice(r[7])
    };
  });

  var BY_SYM = {};
  TOKENS.forEach(function (t) { BY_SYM[t.sym] = t; });

  var CAT_LABEL = {
    L1: ['L1', 'L1'], L2: ['L2', 'L2'], DeFi: ['DeFi', 'DeFi'],
    Oracle: ['ORACLE', 'ORACLE'], AI: ['AI', 'AI'], Meme: ['MEME', 'MEME'], Infra: ['INFRA', 'INFRA']
  };

  window.UNIVERSE = {
    tokens: TOKENS,
    bySym: BY_SYM,
    catLabel: CAT_LABEL,
    get: function (sym) { return BY_SYM[String(sym).toUpperCase()]; },
    name: function (t) { return window.I18N.lang === 'th' ? t.nameTh : t.name; }
  };
})();
