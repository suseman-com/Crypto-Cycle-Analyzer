/* ============================================================
   i18n — English / ไทย
   ============================================================ */
(function () {
  'use strict';

  var DICT = {
    /* ---------- shell ---------- */
    'app.title': ['Crypto Cycle Intelligence', 'Crypto Cycle Intelligence'],
    'app.subtitle': ['Pre-Investment Risk & Cycle Analyzer · 3-column decision terminal', 'วิเคราะห์ความเสี่ยงและรอบตลาดก่อนลงทุน · แดชบอร์ดตัดสินใจ 3 คอลัมน์'],
    'app.asof': ['AS OF', 'ข้อมูล ณ'],
    'app.method': ['METHODOLOGY', 'ระเบียบวิธี'],
    'ds.statement': [
      '<strong>Data source statement:</strong> All data is sourced in real-time exclusively from public on-chain APIs and public market data providers (Solana RPC, Helius, Alchemy, CoinGecko, Birdeye, TokenUnlocks, on-chain vesting contracts and perpetual funding-rate feeds). No proprietary or delayed data.',
      '<strong>แหล่งข้อมูล:</strong> ข้อมูลทั้งหมดดึงแบบเรียลไทม์จาก API สาธารณะบนเชนและผู้ให้บริการข้อมูลตลาดสาธารณะเท่านั้น (Solana RPC, Helius, Alchemy, CoinGecko, Birdeye, TokenUnlocks, สัญญา vesting บนเชน และฟีดFunding Rate ของตลาดPerpetual) ไม่มีข้อมูลลิขสิทธิ์เฉพาะหรือข้อมูลล่าช้า'
    ],
    'ds.badge': ['PUBLIC APIs ONLY', 'เฉพาะ API สาธารณะ'],

    /* ---------- share / install / pull-to-refresh ---------- */
    'share.btn': ['Share', 'แชร์'],
    'share.copied': ['Link copied — it carries your tokens, size, horizon and risk profile', 'คัดลอกลิงก์แล้ว — ลิงก์จำเหรียญ ขนาดทุน ระยะเวลา และระดับความเสี่ยงไว้'],
    'share.title': ['Crypto Cycle Intelligence', 'Crypto Cycle Intelligence'],
    'share.fail': ['Could not copy the link', 'คัดลอกลิงก์ไม่สำเร็จ'],
    'install.btn': ['Install app', 'ติดตั้งแอป'],
    'install.hint': ['Add Crypto Cycle Intelligence to your home screen', 'เพิ่ม Crypto Cycle Intelligence ลงหน้าจอโฮม'],
    'install.done': ['App installed', 'ติดตั้งเรียบร้อย'],
    'ptr.pull': ['Pull to refresh', 'ดึงลงเพื่ออัปเดตราคา'],
    'ptr.release': ['Release to refresh', 'ปล่อยเพื่ออัปเดต'],
    'ptr.loading': ['Refreshing…', 'กำลังอัปเดต…'],
    'ptr.done': ['Prices updated', 'อัปเดตราคาแล้ว'],

    /* ---------- mobile / desktop-mode notice ---------- */
    'mb.tag': ['LARGE SCREEN RECOMMENDED', 'แนะนำให้ใช้หน้าจอใหญ่'],
    'mb.title': ['The full terminal is built for desktop', 'แดชบอร์ดเต็มรูปแบบออกแบบสำหรับเดสก์ท็อป'],
    'mb.body': ['A single-column mobile view is ready for you, but Crypto Cycle Intelligence is designed for a wide landscape screen (1180 px): three decision columns side by side, full-width cycle charts and hover tooltips. Switch to desktop mode to see everything at once.',
      'มีมุมมองมือถือแบบคอลัมน์เดียวเตรียมไว้ให้แล้ว แต่ Crypto Cycle Intelligence ออกแบบมาสำหรับหน้าจอกว้างแนวนอน (1180 px) — สามคอลัมน์ตัดสินใจเคียงกัน กราฟรอบตลาดเต็มความกว้าง และ tooltip ตอนชี้ เปิดโหมดเดสก์ท็อปเพื่อเห็นครบทุกส่วนพร้อมกัน'],
    'mb.ios': ['Tap the <b>aA</b> button in the address bar → <b>Request Desktop Website</b>.',
      'กดปุ่ม <b>aA</b> ข้างช่องที่อยู่เว็บ → <b>Request Desktop Website</b>'],
    'mb.android': ['Open the <b>⋮</b> menu → tick <b>Desktop site</b>.',
      'เปิดเมนู <b>⋮</b> → เลือก <b>Desktop site</b>'],
    'mb.cta': ['Continue in mobile view', 'ใช้โหมดมือถือต่อ'],
    'mb.foot': ['The mobile view uses a single column with bottom navigation and swipe gestures. You can reopen this card any time from the DESKTOP MODE pill.',
      'มุมมองมือถือใช้เลย์เอาต์คอลัมน์เดียว มีแถบนำทางด้านล่างและปัดนิ้วสลับหน้า เปิดการ์ดนี้ซ้ำได้ทุกเมื่อจากปุ่ม DESKTOP MODE'],
    'mb.reopen': ['DESKTOP MODE', 'โหมดเดสก์ท็อป'],
    'mb.tab.pf': ['Portfolio', 'พอร์ต'],
    'mb.tab.risk': ['Risk', 'ความเสี่ยง'],
    'mb.tab.strat': ['Strategy', 'กลยุทธ์'],
    'mb.tab.setup': ['Setup', 'ตั้งค่า'],
    'mb.setup.eyebrow': ['SETUP', 'ตั้งค่า'],
    'mb.setup.title': ['Universe, size & risk', 'สินทรัพย์ ขนาด และความเสี่ยง'],
    'mb.setup.done': ['Show results', 'ดูผลลัพธ์'],
    'mb.desktop': ['Switch to desktop mode', 'สลับไปโหมดเดสก์ท็อป'],
    'mb.lang': ['Language', 'ภาษา'],

    /* ---------- credits ---------- */
    'method.credits': ['Credits', 'เครดิต'],
    'credit.kicker': ['DESIGNED & MAINTAINED BY', 'ออกแบบและดูแลโดย'],
    'credit.line': ['suseman team <span class="credit-sep">·</span> developers behind <code>$T0XHOOD</code>',
      'suseman team <span class="credit-sep">·</span> ทีมผู้พัฒนา <code>$T0XHOOD</code>'],

    /* ---------- market price strip ---------- */
    'px.title': ['MARKET PRICES', 'ราคาตลาด'],
    'px.sub': ['current · 24h change', 'ล่าสุด · เปลี่ยนแปลง 24 ชม.'],
    'px.mcap': ['Market cap', 'มูลค่าตลาด'],
    'px.src': ['Source', 'แหล่งข้อมูล'],

    /* ---------- column rails ---------- */
    'col.left': ['Portfolio & Cycle', 'พอร์ตและรอบตลาด'],
    'col.center': ['On-chain & Unlock Risk', 'ความเสี่ยงบนเชนและปลดล็อก'],
    'col.right': ['Strategy & Decision', 'กลยุทธ์และการตัดสินใจ'],
    'col.fold': ['Collapse this column', 'ย่อคอลัมน์นี้'],
    'col.unfold': ['Expand this column back', 'ขยายคอลัมน์นี้กลับ'],
    'col.expand': ['Expand to full screen', 'ขยายเต็มหน้าจอ'],
    'col.restore': ['Back to 3-column view (Esc)', 'กลับมุมมอง 3 คอลัมน์ (Esc)'],
    'col.back': ['3-column view', 'มุมมอง 3 คอลัมน์'],

    /* ---------- controls ---------- */
    'ctrl.tokenSearch': ['TOKEN SEARCH', 'ค้นหาโทเคน'],
    'ctrl.multi': ['multi-select', 'เลือกได้หลายตัว'],
    'ctrl.searchPh': ['Search any asset — BTC, ETH, SOL, TIA…', 'ค้นหาสินทรัพย์ — BTC, ETH, SOL, TIA…'],
    'ctrl.investSize': ['INVESTMENT SIZE', 'ขนาดเงินลงทุน'],
    'ctrl.horizon': ['TIME HORIZON', 'ระยะเวลาถือ'],
    'ctrl.horizonHint': ['holding window', 'ช่วงเวลาถือครอง'],
    'ctrl.fullCycle': ['FULL CYCLE', 'ทั้งรอบ'],
    'ctrl.riskTol': ['RISK TOLERANCE', 'ระดับความเสี่ยง'],
    'ctrl.riskHint': ['affects sizing & thresholds', 'มีผลต่อขนาดและเกณฑ์'],
    'risk.conservative': ['CONSERVATIVE', 'อนุรักษ์นิยม'],
    'risk.moderate': ['MODERATE', 'ปานกลาง'],
    'risk.aggressive': ['AGGRESSIVE', 'เชิงรุก'],
    'ctrl.noResults': ['No asset matches your search.', 'ไม่พบสินทรัพย์ที่ค้นหา'],
    'ctrl.chipsEmpty': ['No tokens selected — search above to build your universe.', 'ยังไม่ได้เลือกโทเคน — ค้นหาด้านบนเพื่อสร้างพอร์ต'],
    'ctrl.allSelected': ['All listed assets already selected', 'เลือกสินทรัพย์ทั้งหมดแล้ว'],
    'ctrl.kbdHint': ['↑↓ navigate · Enter add · Esc close', '↑↓ เลื่อน · Enter เพิ่ม · Esc ปิด'],

    /* ---------- footer ---------- */
    'foot.warningKicker': ['BEHAVIOURAL WARNING', 'คำเตือนด้านพฤติกรรม'],
    'foot.warning': ['Strong performance in a bull market does not equal investment skill.', 'ผลตอบแทนดีในตลาดขาขึ้น ไม่ได้แปลว่ามีทักษะการลงทุน'],
    'foot.riskOverview': ['COMBINED RISK OVERVIEW', 'ภาพรวมความเสี่ยงรวม'],
    'foot.biases': ['BEHAVIOURAL BIAS ALERTS', 'สัญญาณอคติทางพฤติกรรม'],
    'foot.biasEmpty': ['Select assets to surface bias alerts.', 'เลือกสินทรัพย์เพื่อแสดงคำเตือนอคติ'],
    'foot.disclaimerKicker': ['DISCLAIMER', 'ข้อจำกัดความรับผิด'],
    'foot.disclaimer': ['For informational and analytical purposes only. Not financial advice.', 'เพื่อการศึกษาและวิเคราะห์เท่านั้น ไม่ใช่คำแนะนำทางการเงิน'],

    /* ---------- common ---------- */
    'c.low': ['LOW', 'ต่ำ'], 'c.medium': ['MEDIUM', 'กลาง'], 'c.high': ['HIGH', 'สูง'],
    'c.risk': ['risk', 'ความเสี่ยง'],
    'c.of': ['of', 'จาก'],
    'c.vs': ['vs', 'เทียบ'],
    'c.na': ['n/a', 'ไม่มีข้อมูล'],
    'c.await': ['Awaiting selection', 'รอการเลือก'],
    'c.simulated': ['SIMULATED', 'จำลอง'],
    'c.live': ['LIVE', 'เรียลไทม์'],
    'c.model': ['MODEL DATA', 'ข้อมูลแบบจำลอง'],
    'c.snapshot': ['SNAPSHOT', 'สแนปชอต'],
    'c.liveFail': ['LIVE FEED BLOCKED', 'การเชื่อมต่อสดถูกบล็อก'],
    'c.peerAvg': ['peer avg', 'ค่าเฉลี่ยกลุ่ม'],
    'c.today': ['today', 'วันนี้'],
    'c.days': ['days', 'วัน'],
    'c.months': ['months', 'เดือน'],
    'c.d': ['d', 'วัน'],
    'c.updateLive': ['REFRESH LIVE', 'ดึงข้อมูลสด'],
    'c.showing': ['Showing', 'แสดง'],
    'c.ofTotal': ['of', 'จาก'],

    /* ---------- empty states ---------- */
    'empty.left.title': ['Build your analysis universe', 'สร้างชุดสินทรัพย์เพื่อวิเคราะห์'],
    'empty.left.body': ['Search and add any tokens above. Cycle, portfolio and drawdown analytics appear instantly — no pre-loaded examples.', 'ค้นหาและเพิ่มโทเคนด้านบน ระบบจะคำนวณรอบตลาด พอร์ต และ drawdown ทันที'],
    'empty.left.s1': ['Search a ticker (e.g. SOL, TIA)', 'ค้นหาชื่อย่อ (เช่น SOL, TIA)'],
    'empty.left.s2': ['Set investment size & horizon', 'กำหนดเงินลงทุนและระยะเวลา'],
    'empty.left.s3': ['Review risk score before committing', 'ตรวจคะแนนความเสี่ยงก่อนลงทุน'],
    'empty.browse': ['BROWSE BY SECTOR', 'เลือกตามหมวด'],
    'empty.cta': ['Search {n} assets', 'ค้นหา {n} สินทรัพย์'],
    'empty.center.s3': ['Funding sentiment & leverage', 'ความรู้สึก funding และเลเวอเรจ'],
    'empty.center.s2': ['Top-10 / top-50 concentration', 'การกระจุกตัว 10/50 อันดับ'],
    'empty.center.s1': ['Unlock calendar & overhang', 'ปฏิทินปลดล็อกและแรงกด'],
    'empty.right.s1': ['DCA vs lump-sum on real history', 'DCA เทียบลงครั้งเดียวจากราคาจริง'],
    'empty.right.s2': ['Drawdown protection & opportunity cost', 'การป้องกัน drawdown และต้นทุนโอกาส'],
    'empty.right.s3': ['Six-gate pre-investment checklist', 'เช็คลิสต์ก่อนลงทุน 6 ด่าน'],
    'empty.center.title': ['On-chain risk module idle', 'โมดูลความเสี่ยงบนเชนยังไม่ทำงาน'],
    'empty.center.body': ['Unlock schedule, holder concentration and funding-rate risk are computed per selected asset.', 'ตารางปลดล็อก สัดส่วนผู้ถือ และความเสี่ยง funding จะคำนวณตามสินทรัพย์ที่เลือก'],
    'empty.right.title': ['Decision support idle', 'ระบบช่วยตัดสินใจยังไม่ทำงาน'],
    'empty.right.body': ['DCA vs lump-sum simulation and the pre-investment checklist activate with your selection.', 'การจำลอง DCA เทียบลงทุนครั้งเดียวและเช็คลิสต์จะทำงานเมื่อเลือกสินทรัพย์'],

    /* ---------- left column ---------- */
    'left.pf.title': ['Portfolio Performance & Cycle Analysis', 'ผลตอบแทนพอร์ตและการวิเคราะห์รอบ'],
    'left.pf.sub': ['Equal-weight basket · window', 'พอร์ตน้ำหนักเท่ากัน · ช่วง'],
    'pf.initial': ['INITIAL CAPITAL', 'เงินทุนเริ่มต้น'],
    'pf.peak': ['PEAK VALUE', 'มูลค่าสูงสุด'],
    'pf.current': ['CURRENT VALUE', 'มูลค่าปัจจุบัน'],
    'pf.fromPeak': ['from peak', 'จากจุดสูงสุด'],
    'pf.totalRet': ['total', 'รวม'],
    'left.m.cagr': ['CAGR', 'อัตราเติบโตต่อปี'],
    'left.m.cagr.s': ['annualised, window', 'ต่อปีตามช่วงเวลา'],
    'left.m.vol': ['VOLATILITY', 'ความผันผวน'],
    'left.m.vol.s': ['annualised σ', 'ต่อปี (σ)'],
    'left.m.mdd': ['MAX DRAWDOWN', 'ขาดทุนสูงสุด'],
    'left.m.mdd.s': ['peak-to-trough', 'จากยอดถึงก้น'],
    'left.m.crs': ['CYCLE REL. STRENGTH', 'ความแข็งแกร่งเทียบรอบ'],
    'left.m.crs.s': ['vs BTC this cycle', 'เทียบ BTC รอบนี้'],
    'left.pf.curve': ['PORTFOLIO EQUITY CURVE', 'เส้นมูลค่าพอร์ต'],

    'left.bb.title': ['Historical Bull vs Bear Performance', 'ผลตอบแทนตลาดขาขึ้น vs ขาลง'],
    'left.bb.sub': ['per-asset averages across all completed cycles', 'ค่าเฉลี่ยต่อสินทรัพย์จากทุกรอบที่ผ่านมา'],
    'bb.th.asset': ['ASSET', 'สินทรัพย์'],
    'bb.th.bull': ['BULL AVG', 'ขาขึ้นเฉลี่ย'],
    'bb.th.bear': ['BEAR AVG', 'ขาลงเฉลี่ย'],
    'bb.th.asym': ['ASYM.', 'อัตราส่วน'],
    'bb.th.verdict': ['PROFILE', 'รูปแบบ'],
    'bb.asym': ['bull/bear payoff asymmetry', 'อัตราส่วนกำไรขาขึ้นต่อขาลง'],
    'bb.prof.high': ['High convexity', 'อัตราทดสูง'],
    'bb.prof.bal': ['Balanced', 'สมดุล'],
    'bb.prof.def': ['Low convexity', 'อัตราทดต่ำ'],
    'bb.prof.thin': ['Thin history', 'ประวัติสั้น'],

    'left.cyc.title': ['Altcoin Performance by Market Cycle', 'ผลตอบแทน Altcoin แยกตามรอบตลาด'],
    'left.cyc.sub': ['return per phase · colour = severity', 'ผลตอบแทนแต่ละช่วง · สี = ระดับ'],
    'cyc.phase': ['PHASE', 'ช่วง'],
    'phase.bull': ['Bull', 'ขาขึ้น'],
    'phase.distribution': ['Distribution', 'แจกจ่าย'],
    'phase.bear': ['Bear', 'ขาลง'],
    'phase.accumulation': ['Accumulation', 'สะสม'],
    'cyc.c1': ['Cycle 1', 'รอบ 1'],
    'cyc.c2': ['Cycle 2', 'รอบ 2'],
    'cyc.c3': ['Cycle 3', 'รอบ 3'],
    'cyc.c1y': ['2016–18', '2016–18'],
    'cyc.c2y': ['2019–22', '2019–22'],
    'cyc.c3y': ['2023–26', '2023–26'],
    'cyc.now': ['CURRENT', 'ปัจจุบัน'],
    'cyc.legend': ['Cycle phase returns for the selected universe. Blank cells = asset not yet listed.', 'ผลตอบแทนตามช่วงรอบของสินทรัพย์ที่เลือก ช่องว่าง = ยังไม่จดทะเบียน'],

    'left.chart.title': ['Price History & Cycle Markers', 'ราคาย้อนหลังและจุดระบุรอบ'],
    'left.chart.sub': ['normalised to 100 at window start', 'ปรับฐานเป็น 100 ที่จุดเริ่ม'],
    'chart.log': ['LOG', 'ลอการิทึม'],
    'chart.lin': ['LINEAR', 'เชิงเส้น'],
    'chart.norm': ['NORM', 'ปรับฐาน'],
    'chart.usd': ['USD', 'USD'],
    'chart.band': ['CYCLE PHASE', 'ช่วงรอบตลาด'],
    'chart.hint': ['Hover for values · click legend to isolate · log scale', 'ชี้เพื่อดูค่า · คลิกคำอธิบายเพื่อแยกเส้น · สเกลลอการิทึม'],
    'c.retry': ['click to retry public feed', 'คลิกเพื่อลองเชื่อมต่อใหม่'],
    'snap.badge': ['cached {age} ago · TTL {ttl}m', 'แคชไว้ {age} ที่แล้ว · อายุ {ttl} นาที'],
    'snap.mode': ['SOURCE MODE', 'โหมดแหล่งข้อมูล'],
    'snap.captured': ['CAPTURED', 'บันทึกเมื่อ'],
    'snap.entries': ['ASSETS CACHED', 'สินทรัพย์ที่แคช'],
    'snap.size': ['SNAPSHOT SIZE', 'ขนาดสแนปชอต'],
    'snap.ttl': ['REFRESH TTL', 'อายุแคช'],
    'snap.key': ['STORAGE KEY', 'คีย์ที่เก็บ'],
    'snap.ago': ['{v} ago', '{v} ที่แล้ว'],
    'method.snap': ['DATA SNAPSHOT', 'สแนปชอตข้อมูล'],
    'method.snapP': [
      'Every successful public-API pull is written to a versioned snapshot in localStorage. On the next open the dashboard paints from that snapshot immediately and makes no network request while it is younger than the TTL; after that it revalidates in the background and keeps the cached values on screen if the provider is unreachable. Click the provenance pill in the header to force a refresh. The snapshot never leaves the browser and stores prices and market caps only — no keys, no positions, no personal data.',
      'ทุกครั้งที่ดึงข้อมูลจาก API สาธารณะสำเร็จ ระบบจะเขียนสแนปชอตแบบมีเวอร์ชันลงใน localStorage เปิดครั้งถัดไปแดชบอร์ดจะวาดจากสแนปชอตทันทีและไม่ยิงเน็ตเวิร์กเลยตราบใดที่ยังไม่เกินอายุแคช หลังจากนั้นจะตรวจสอบใหม่เบื้องหลัง และยังคงแสดงค่าแคชไว้หากเชื่อมต่อผู้ให้บริการไม่ได้ คลิกป้ายสถานะที่หัวจอเพื่อบังคับรีเฟรช สแนปชอตไม่เคยออกจากเบราว์เซอร์และเก็บเฉพาะราคากับมูลค่าตลาด ไม่มีคีย์ ตำแหน่งลงทุน หรือข้อมูลส่วนตัว'
    ],

    /* ---------- center ---------- */
    'center.risk.title': ['Combined Risk Score', 'คะแนนความเสี่ยงรวม'],
    'center.risk.sub': ['weighted unlock · concentration · funding', 'ถ่วงน้ำหนัก ปลดล็อก · สัดส่วนผู้ถือ · funding'],
    'risk.score': ['COMPOSITE', 'คะแนนรวม'],
    'risk.low': ['LOW RISK', 'ความเสี่ยงต่ำ'],
    'risk.medium': ['MEDIUM RISK', 'ความเสี่ยงปานกลาง'],
    'risk.high': ['HIGH RISK', 'ความเสี่ยงสูง'],
    'risk.low.txt': ['Structural risk is contained. Position sizing is the remaining variable — scale in rather than all at once.', 'ความเสี่ยงเชิงโครงสร้างยังคุมได้ ตัวแปรที่เหลือคือขนาดสถานะลงทุน — ทยอยเข้าดีกว่าเข้าครั้งเดียว'],
    'risk.med.txt': ['Mixed signals. One risk vector is elevated — pre-plan an exit and size below your maximum.', 'สัญญาณผสม มีความเสี่ยงหนึ่งด้านสูง ควรวางแผนทางออกและลดขนาดต่ำกว่าสูงสุด'],
    'risk.high.txt': ['Multiple structural risks stack. Unlock overhang and/or holder concentration can overwhelm cycle upside.', 'ความเสี่ยงเชิงโครงสร้างหลายด้านซ้อนกัน แรงกดจากปลดล็อกและ/หรือการกระจุกตัวของผู้ถืออาจกลบขาขึ้นของรอบ'],
    'risk.unlock': ['Unlock Risk', 'ความเสี่ยงการปลดล็อก'],
    'risk.conc': ['Concentration Risk', 'ความเสี่ยงการกระจุกตัว'],
    'risk.fund': ['Funding Risk', 'ความเสี่ยง funding'],
    'risk.w40': ['40%', '40%'], 'risk.w35': ['35%', '35%'], 'risk.w25': ['25%', '25%'],
    'risk.formulaTitle': ['SCORING MODEL', 'แบบจำลองการให้คะแนน'],
    'risk.detail': ['detail', 'รายละเอียด'],
    'risk.thresholds': ['Thresholds for your profile', 'เกณฑ์ตามโปรไฟล์ของคุณ'],
    'risk.components': ['COMPONENT BREAKDOWN (0–100)', 'องค์ประกอบ (0–100)'],

    'center.conc.title': ['On-chain Holder Concentration', 'การกระจุกตัวของผู้ถือบนเชน'],
    'center.conc.sub': ['top-10 / top-50 supply share', 'สัดส่วนการถือ 10/50 อันดับแรก'],
    'conc.top10': ['TOP 10 HOLDERS', 'ผู้ถือ 10 อันดับ'],
    'conc.top50': ['TOP 50 HOLDERS', 'ผู้ถือ 50 อันดับ'],
    'conc.whale': ['WHALE CONCENTRATION', 'การกระจุกตัวของวาฬ'],
    'conc.retail': ['estimated retail float', 'สัดส่วนรายย่อยโดยประมาณ'],
    'conc.others': ['Others', 'อื่น ๆ'],
    'conc.riskLow': ['DISTRIBUTED', 'กระจายตัว'],
    'conc.riskMed': ['MODERATE', 'ปานกลาง'],
    'conc.riskHigh': ['CONCENTRATED', 'กระจุกตัวสูง'],
    'conc.note': ['Top-10 wallets often include exchange cold storage and foundations; verified labels change the read.', 'กระเป๋า 10 อันดับมักรวม cold storage ของตลาดและมูลนิธิ การติดป้ายที่ตรวจสอบแล้วจะเปลี่ยนการตีความ'],

    'center.fund.title': ['Perpetual Funding Rate', 'อัตรา Funding ของ Perpetual'],
    'center.fund.sub': ['8h rate · 180d history', 'อัตรา 8 ชม. · ย้อนหลัง 180 วัน'],
    'fund.apr': ['ANNUALISED', 'ต่อปี'],
    'fund.sentiment': ['SENTIMENT', 'ความรู้สึกตลาด'],
    'fund.neutral': ['NEUTRAL', 'เป็นกลาง'],
    'fund.mild': ['MILD LONG BIAS', 'เอนเอียงฝั่ง long เล็กน้อย'],
    'fund.elevated': ['ELEVATED LEVERAGE', 'เลเวอเรจสูง'],
    'fund.greed': ['EXTREME GREED', 'โลภสุดขั้ว'],
    'fund.negative': ['NEGATIVE / CAPITULATION', 'ติดลบ / ยอมแพ้'],
    'fund.neg.txt': ['Shorts pay longs — crowded downside positioning. Squeeze risk cuts both ways.', 'ฝั่ง short จ่ายให้ long — มีการเดิมพันขาลงหนาแน่น ความเสี่ยง squeeze เกิดได้ทั้งสองทาง'],
    'fund.pos.txt': ['Longs pay shorts — leveraged longs are paying to hold. Correction risk rises with this number.', 'ฝั่ง long จ่ายให้ short — long ที่ใช้เลเวอเรจกำลังจ่ายต้นทุน ความเสี่ยงย่อตัวสูงขึ้นตามค่านี้'],
    'fund.avg': ['180d avg', 'เฉลี่ย 180 วัน'],
    'fund.now': ['now', 'ปัจจุบัน'],

    'center.unlock.title': ['Unlock Calendar & Timeline', 'ปฏิทินและไทม์ไลน์การปลดล็อก'],
    'center.unlock.sub': ['next 12 months · % of circulating supply', '12 เดือนข้างหน้า · % ของอุปทานหมุนเวียน'],
    'unlock.next': ['NEXT UNLOCK', 'ปลดล็อกถัดไป'],
    'unlock.in': ['IN', 'อีก'],
    'unlock.size': ['SIZE', 'ขนาด'],
    'unlock.none': ['NO SCHEDULED UNLOCK', 'ไม่มีกำหนดปลดล็อก'],
    'unlock.none.txt': ['Fully circulating or no public vesting contract — supply is not a forward risk here.', 'หมุนเวียนเต็มหรือไม่มีสัญญา vesting สาธารณะ — อุปทานไม่ใช่ความเสี่ยงล่วงหน้า'],
    'unlock.12m': ['12M SCHEDULE', 'แผน 12 เดือน'],
    'unlock.avgAsset': ['avg / asset', 'เฉลี่ย/สินทรัพย์'],
    'unlock.events': ['events', 'รายการ'],
    'unlock.today': ['TODAY', 'วันนี้'],
    'unlock.list': ['UPCOMING', 'กำลังจะมาถึง'],
    'unlock.type.team': ['Team', 'ทีม'],
    'unlock.type.investor': ['Investors', 'นักลงทุน'],
    'unlock.type.ecosystem': ['Ecosystem', 'ระบบนิเวศ'],
    'unlock.type.foundation': ['Foundation', 'มูลนิธิ'],
    'unlock.type.airdrop': ['Airdrop', 'Airdrop'],

    'center.impact.title': ['Cumulative Unlock Impact & Liquidity', 'ผลกระทบสะสมและสภาพคล่อง'],
    'center.impact.sub': ['supply overhang vs. daily traded value', 'แรงกดอุปทานเทียบมูลค่าซื้อขายต่อวัน'],
    'impact.3m': ['3 MONTHS', '3 เดือน'],
    'impact.6m': ['6 MONTHS', '6 เดือน'],
    'impact.12m': ['12 MONTHS', '12 เดือน'],
    'impact.ofCirc': ['of circ. supply', 'ของอุปทานหมุนเวียน'],
    'impact.daysVol': ['days of volume', 'เท่าวันซื้อขาย'],
    'liq.title': ['LIQUIDITY', 'สภาพคล่อง'],
    'liq.vol24': ['24h volume', 'มูลค่าซื้อขาย 24 ชม.'],
    'liq.turnover': ['turnover', 'อัตราหมุนเวียน'],
    'liq.depth': ['depth vs size', 'ความลึกเทียบขนาด'],
    'liq.exit': ['est. exit slippage', 'ค่าลื่นไถลขาออก approx.'],
    'liq.thin': ['THIN', 'บาง'],
    'liq.ok': ['ADEQUATE', 'เพียงพอ'],
    'liq.deep': ['DEEP', 'ลึก'],
    'liq.exitWarn': ['Your size is large relative to daily volume — split entry/exit across sessions.', 'ขนาดเงินของคุณใหญ่เมื่อเทียบปริมาณซื้อขายต่อวัน — ควรแบ่งเข้า/ออกหลายรอบ'],

    /* ---------- right ---------- */
    'right.dca.title': ['DCA vs Lump Sum', 'DCA เทียบลงทุนครั้งเดียว'],
    'right.dca.sub': ['simulation · same capital & window', 'จำลอง · เงินและช่วงเวลาเดียวกัน'],
    'dca.lump': ['LUMP SUM', 'ลงครั้งเดียว'],
    'dca.dca': ['DCA (MONTHLY)', 'DCA (รายเดือน)'],
    'dca.final': ['final value', 'มูลค่าสุดท้าย'],
    'dca.avgCost': ['avg cost vs now', 'ต้นทุนเฉลี่ยเทียบราคาปัจจุบัน'],
    'dca.mdd': ['max drawdown', 'ขาดทุนสูงสุด'],
    'dca.protection': ['drawdown protection', 'การป้องกัน drawdown'],
    'dca.opp': ['OPPORTUNITY COST', 'ต้นทุนโอกาส'],
    'dca.units': ['units acquired', 'จำนวนหน่วยที่ได้'],
    'dca.dcaShort': ['DCA', 'DCA'],
    'dca.lumpShort': ['Lump @ peak', 'ลงที่ยอด'],
    'dca.winDca': ['DCA wins', 'DCA ชนะ'],
    'dca.winLump': ['Lump sum wins', 'ลงครั้งเดียวชนะ'],
    'dca.tie': ['Even', 'พอ ๆ กัน'],
    'dca.curve': ['CAPITAL DEPLOYED VS VALUE', 'เงินที่ลงจริงเทียบมูลค่า'],
    'dca.better': ['better by', 'ดีกว่า'],
    'dca.oppTxt': ['Cost of not deploying capital immediately, measured at window end.', 'ต้นทุนของการไม่ลงเงินทันที วัดที่จุดสิ้นสุดช่วง'],
    'dca.window': ['SIM WINDOW', 'ช่วงจำลอง'],
    'dca.cur': ['Current', 'ปัจจุบัน'],
    'dca.prevbear': ['Through 22 bear', 'ผ่านหมี 2022'],
    'dca.cyc22': ['Cycle 2', 'รอบ 2'],
    'dca.cyc18': ['Through 18 bear', 'ผ่านหมี 2018'],

    'right.scen.title': ['DCA Through Previous Bear Markets', 'DCA ระหว่างตลาดหมีที่ผ่านมา'],
    'right.scen.sub': ['buying through drawdown vs. timing the bottom', 'ซื้อระหว่างขาดทุน เทียบจับจังหวะก้น'],
    'scen.hdr': ['SCENARIO', 'สถานการณ์'],
    'scen.dca': ['DCA result', 'ผล DCA'],
    'scen.lump': ['Lump at peak', 'ลงครั้งเดียวที่ยอด'],
    'scen.dcaNote': ['Continuing monthly buys through the drawdown', 'ซื้อรายเดือนต่อเนื่องระหว่างขาดทุน'],
    'scen.lumpNote': ['Single entry at the cycle top', 'เข้าครั้งเดียวที่ยอดรอบ'],
    'scen.verdict': ['BOTTOM LINE', 'สรุป'],
    'scen.txt.dca': ['Buying through the bear compounded units at lower cost — the drawdown became the edge.', 'การซื้อระหว่างหมีสะสมหน่วยได้ถูกลง — drawdown กลายเป็นความได้เปรียบ'],
    'scen.txt.lump': ['A single top entry needed the full next bull run just to recover. Timing risk dominated.', 'การเข้าครั้งเดียวที่ยอดต้องรอขาขึ้นรอบถัดไปเต็มรอบเพียงเพื่อคืนทุน ความเสี่ยงจับจังหวะครอบงำ'],
    'scen.empty': ['Add assets with history through 2018 or 2022 to run this scenario.', 'เพิ่มสินทรัพย์ที่มีประวัติช่วง 2018 หรือ 2022 เพื่อจำลอง'],

    'right.check.title': ['Pre-Investment Checklist', 'เช็คลิสต์ก่อนลงทุน'],
    'right.check.sub': ['six gates · every one must pass or be accepted', 'หกด่าน · ต้องผ่านหรือยอมรับทุกข้อ'],
    'chk.combined': ['Combined Risk Score', 'คะแนนความเสี่ยงรวม'],
    'chk.conc': ['Holder Concentration Risk', 'ความเสี่ยงการกระจุกตัว'],
    'chk.fund': ['Funding Rate Sentiment', 'ความรู้สึกจาก Funding'],
    'chk.cyc': ['Altcoin Cycle Behaviour', 'พฤติกรรม Altcoin ตามรอบ'],
    'chk.dca': ['DCA Effectiveness', 'ประสิทธิผลของ DCA'],
    'chk.reco': ['Overall Recommendation', 'ข้อแนะนำโดยรวม'],
    'chk.pass': ['PASS', 'ผ่าน'],
    'chk.watch': ['WATCH', 'เฝ้าระวัง'],
    'chk.fail': ['FAIL', 'ไม่ผ่าน'],
    'reco.favorable': ['FAVORABLE', 'น่าลงทุน'],
    'reco.caution': ['PROCEED WITH CAUTION', 'ลงทุนอย่างระวัง'],
    'reco.avoid': ['HIGH RISK — AVOID OR REDUCE SIZE', 'ความเสี่ยงสูง — เลี่ยงหรือลดขนาด'],
    'reco.favorable.txt': ['Structural risk is acceptable for this profile. Deploy in tranches and keep a cash buffer for drawdowns.', 'ความเสี่ยงเชิงโครงสร้างอยู่ในเกณฑ์รับได้สำหรับโปรไฟล์นี้ ทยอยลงและกันเงินสดสำรอง'],
    'reco.caution.txt': ['Some gates are amber. Deploy a partial position, keep dry powder and re-check after the next unlock.', 'มีบางด่านเป็นสีเหลือง ลงบางส่วน กันเงินสด และตรวจซ้ำหลังการปลดล็อกรอบถัดไป'],
    'reco.avoid.txt': ['Risk gates fail together. Size down materially or wait for the unlock overhang to clear.', 'ด่านความเสี่ยงล้มพร้อมกัน ควรลดขนาดอย่างมีนัยสำคัญหรือรอให้แรงกดจากปลดล็อกหมดไป'],
    'reco.suggested': ['SUGGESTED SIZE', 'ขนาดที่แนะนำ'],
    'reco.ofIntended': ['of intended', 'ของที่ตั้งใจ'],
    'reco.maxPos': ['MAX POSITION', 'สัดส่วนสูงสุด'],
    'reco.review': ['REVIEW IN', 'ทบทวนใน'],
    'reco.gates': ['GATES PASSED', 'ด่านที่ผ่าน'],
    'reco.wait': ['wait for unlock', 'รอปลดล็อก'],
    'reco.buffer': ['cash buffer', 'เงินสดสำรอง'],

    /* ---------- checklist rationale ---------- */
    'r.conc.low': ['Top-10 hold {v}% — distributed enough that no single wallet can dictate price.', '10 อันดับถือ {v}% — กระจายพอที่กระเป๋าเดียวกำหนดราคาไม่ได้'],
    'r.conc.med': ['Top-10 hold {v}% — notable overhang if a large holder distributes.', '10 อันดับถือ {v}% — มีแรงกดหากผู้ถือรายใหญ่ขาย'],
    'r.conc.high': ['Top-10 hold {v}% — a single wallet can move the book.', '10 อันดับถือ {v}% — กระเป๋าเดียวขยับราคาได้'],
    'r.fund.pos': ['{v}% per 8h — longs paying to hold, leverage is crowded.', '{v}% ต่อ 8 ชม. — ฝั่ง long จ่ายต้นทุน เลเวอเรจหนาแน่น'],
    'r.fund.neg': ['{v}% per 8h — shorts paying; downside is crowded.', '{v}% ต่อ 8 ชม. — ฝั่ง short จ่าย ฝั่งขาลงหนาแน่น'],
    'r.fund.neu': ['{v}% per 8h — balanced positioning, no leverage excess.', '{v}% ต่อ 8 ชม. — สมดุล ไม่มีเลเวอเรจเกิน'],
    'r.unlock.none': ['No scheduled unlock — forward supply pressure is absent.', 'ไม่มีกำหนดปลดล็อก — ไม่มีแรงกดอุปทานล่วงหน้า'],
    'r.unlock.next': ['{p}% of supply unlocks in {d}d — dilutive event inside your horizon.', '{p}% ของอุปทานปลดล็อกใน {d} วัน — เหตุการณ์เจือจางภายในระยะถือ'],
    'r.cyc.thin': ['Listed only {y} — no full bear cycle to test behaviour.', 'จดทะเบียนปี {y} — ยังไม่ผ่านหมีเต็มรอบ'],
    'r.cyc.bear': ['Bear-cycle average {v} — {p} relative damage vs the basket.', 'ค่าเฉลี่ยขาลง {v} — เทียบความเสียหายกับกลุ่ม {p}'],
    'r.dca.ok': ['DCA beat lump sum by {v} in the last bear — averaging works here.', 'DCA ชนะลงครั้งเดียว {v} ในหมีครั้งล่าสุด — การเฉลี่ยได้ผล'],
    'r.dca.bad': ['Lump sum beat DCA by {v} — averaging cost you capital.', 'ลงครั้งเดียวชนะ DCA {v} — การเฉลี่ยทำให้เสียโอกาส'],

    /* ---------- behavioural ---------- */
    'bias.recency': ['Recency bias', 'อคติช่วงล่าสุด'],
    'bias.fomo': ['FOMO', 'FOMO'],
    'bias.anchor': ['Anchoring', 'ยึดติดราคาเดิม'],
    'bias.loss': ['Loss aversion', 'รังเกียจการขาดทุน'],
    'bias.conc': ['Concentration bias', 'อคติกระจุกตัว'],
    'bias.survivor': ['Survivorship bias', 'อคติผู้รอดชีวิต'],
    'bias.overconf': ['Overconfidence', 'มั่นใจเกินจริง'],
    'bias.narr': ['Narrative chasing', 'ไล่ตามกระแสเล่า'],
    'bias.dispos': ['Disposition effect', 'ขายกำไรเร็วเกิน'],
    'bias.unlock': ['Unlock blindness', 'มองข้ามการปลดล็อก'],
    'bias.empty': ['No alerts — selection is too small to read behaviour.', 'ไม่มีคำเตือน — ข้อมูลน้อยเกินไป'],

    /* ---------- methodology drawer ---------- */
    'method.eyebrow': ['TRANSPARENCY', 'ความโปร่งใส'],
    'method.title': ['Methodology, formulas & data provenance', 'ระเบียบวิธี สูตร และที่มาของข้อมูล'],
    'method.prov': ['DATA PROVENANCE', 'ที่มาของข้อมูล'],
    'method.provP': ['Live prices are requested directly from public provider APIs in the browser. When a public endpoint is unreachable (CORS, geo-block, rate limit) the dashboard falls back to its deterministic analytical model and says so in the header badge — the fallback is never presented as live data.', 'ราคาสดถูกเรียกจาก API สาธารณะโดยตรงในเบราว์เซอร์ หากเชื่อมต่อไม่ได้ (CORS, ข้อจำกัดพื้นที่, rate limit) แดชบอร์ดจะใช้แบบจำลองวิเคราะห์ที่กำหนดค่าได้แน่นอน และแจ้งสถานะที่ป้ายหัวจอ — ไม่แสดงข้อมูลจำลองว่าเป็นข้อมูลสด'],
    'method.risk': ['COMBINED RISK SCORE', 'คะแนนความเสี่ยงรวม'],
    'method.riskP': ['Composite of three structural risk vectors, weighted 40/35/25. Each component is normalised to 0–100 before weighting so the result is comparable across assets.', 'รวมความเสี่ยงเชิงโครงสร้างสามด้าน น้ำหนัก 40/35/25 แต่ละองค์ประกอบปรับฐานเป็น 0–100 ก่อนถ่วงน้ำหนัก ผลลัพธ์จึงเทียบข้ามสินทรัพย์ได้'],
    'method.c1': ['Unlock Risk', 'ความเสี่ยงการปลดล็อก'],
    'method.c1f': ['(Unlock Amount ÷ Circulating Supply × 100) × (30 ÷ Days Until Unlock) × Volatility Multiplier (1.0–2.0)', '(มูลค่าปลดล็อก ÷ อุปทานหมุนเวียน × 100) × (30 ÷ จำนวนวันถึงปลดล็อก) × ตัวคูณความผันผวน (1.0–2.0)'],
    'method.c2': ['Concentration Risk', 'ความเสี่ยงการกระจุกตัว'],
    'method.c2f': ['Top-10 Holder % × 1.5', 'สัดส่วนผู้ถือ 10 อันดับแรก % × 1.5'],
    'method.c3': ['Funding Risk', 'ความเสี่ยง funding'],
    'method.c3f': ['|Funding Rate| × 100 × Direction Multiplier', '|Funding Rate| × 100 × ตัวคูณทิศทาง'],
    'method.norm': ['NORMALISERS', 'ค่าปรับฐาน'],
    'method.normP': ['To place the three components on one scale the model applies documented constants: unlock score ×8; funding score ×1,700 per 1% of 8-hour funding (so 0.01% ≈ 11% APR ≈ 17/100, 0.03% ≈ 51/100). Concentration needs no rescaling. Direction multiplier is 1.00–1.30 when funding is extremely positive and 0.80–0.95 when negative, because crowded longs are the larger long-side risk.', 'เพื่อให้ทั้งสามองค์ประกอบอยู่บนสเกลเดียวกัน แบบจำลองใช้ค่าคงที่ที่เปิดเผย: คะแนนปลดล็อก ×8; คะแนน funding ×1,700 ต่อ 1% ของ funding 8 ชั่วโมง (เช่น 0.01% ≈ 11% ต่อปี ≈ 17/100, 0.03% ≈ 51/100) ส่วนการกระจุกตัวไม่ต้องปรับฐาน ตัวคูณทิศทาง 1.00–1.30 เมื่อ funding บวกจัด และ 0.80–0.95 เมื่อติดลบ เพราะ long ที่แออัดคือความเสี่ยงใหญ่ของฝั่ง long'],
    'method.thr': ['THRESHOLDS BY RISK PROFILE', 'เกณฑ์ตามระดับความเสี่ยง'],
    'method.thrP': ['The specification thresholds (<20 low, 20–40 medium, >40 high) are the Moderate profile. Conservative and Aggressive shift the bands, and the position cap, accordingly.', 'เกณฑ์ตามข้อกำหนด (<20 ต่ำ, 20–40 กลาง, >40 สูง) คือโปรไฟล์ปานกลาง โปรไฟล์อนุรักษ์นิยมและเชิงรุกเลื่อนช่วงและเพดานสัดส่วนตามนั้น'],
    'method.metrics': ['PERFORMANCE METRICS', 'ตัวชี้วัดผลตอบแทน'],
    'method.metricsP': ['CAGR = (End ÷ Start)^(365 ÷ Days) − 1. Volatility = annualised standard deviation of daily log returns (√365). Max drawdown is measured peak-to-trough on the daily equity curve. Cycle Relative Strength compares the asset return in the live cycle against BTC in the same cycle, expressed as a multiple and a 0–100 index.', 'CAGR = (สิ้นสุด ÷ เริ่ม)^(365 ÷ วัน) − 1 ความผันผวน = ค่าเบี่ยงเบนมาตรฐานต่อปีของ log return รายวัน (√365) Max drawdown วัดจากยอดถึงก้นบนเส้นรายวัน Cycle Relative Strength เปรียบเทียบผลตอบแทนสินทรัพย์ในรอบปัจจุบันกับ BTC รอบเดียวกัน แสดงเป็นตัวคูณและดัชนี 0–100'],
    'method.dca': ['DCA SIMULATION', 'การจำลอง DCA'],
    'method.dcaP': ['Equal capital is deployed either as a single entry on day one, or in equal monthly tranches across the same window. Both strategies use the same daily closes, no fees or slippage are applied, and all values are marked at the window end.', 'เงินจำนวนเท่ากันถูกใช้ลงครั้งเดียวในวันแรก หรือแบ่งซื้อรายเดือนเท่า ๆ กันในช่วงเดียวกัน ทั้งสองกลยุทธ์ใช้ราคาปิดรายวันชุดเดียวกัน ไม่หักค่าธรรมเนียมหรือค่าลื่นไถล และคิดมูลค่าที่จุดสิ้นสุดช่วง'],
    'method.cyc': ['CYCLE DEFINITIONS', 'นิยามรอบตลาด'],
    'method.cycP': ['Phases are set by halving-anchored macro cycles: accumulation, bull, distribution, bear. Returns are computed from daily closes inside each phase; assets not yet listed in a phase are left blank rather than back-filled.', 'ช่วงต่าง ๆ กำหนดตามรอบมหภาคที่ยึดฮาล์ฟวิ่ง: สะสม ขาขึ้น แจกจ่าย ขาลง ผลตอบแทนคำนวณจากราคาปิดรายวันในแต่ละช่วง สินทรัพย์ที่ยังไม่จดทะเบียนจะเว้นว่าง ไม่เติมข้อมูลย้อนหลัง'],
    'method.limits': ['KNOWN LIMITATIONS', 'ข้อจำกัดที่ทราบ'],
    'method.limitsP': ['Top-holder wallets are not entity-clustered. Unlock schedules rely on public vesting contracts and can change. Funding is a single-venue snapshot. Historical price series in fallback mode are a deterministic model calibrated to public market history, not a substitute for an exchange archive.', 'กระเป๋าผู้ถือรายใหญ่ยังไม่ได้จัดกลุ่มตามนิติบุคคล ตารางปลดล็อกอ้างอิงสัญญา vesting สาธารณะและอาจเปลี่ยนได้ Funding เป็นข้อมูลจากตลาดเดียว ราคาย้อนหลังในโหมดสำรองเป็นแบบจำลองที่ปรับเทียบกับประวัติตลาดสาธารณะ ไม่ใช่ข้อมูลแทนคลังตลาด'],
    'method.disclaimer': ['DISCLAIMER', 'ข้อจำกัดความรับผิด'],
    'method.disclaimerP': ['For informational and analytical purposes only. Not financial advice. Past cycle behaviour does not guarantee future returns.', 'เพื่อการศึกษาและวิเคราะห์เท่านั้น ไม่ใช่คำแนะนำทางการเงิน พฤติกรรมรอบในอดีตไม่รับประกันผลตอบแทนในอนาคต']
  };

  var LANG = 'en';
  var listeners = [];

  function t(key, vars) {
    var entry = DICT[key];
    var s = entry ? (entry[LANG === 'th' ? 1 : 0] || entry[0]) : key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
      });
    }
    return s;
  }

  function apply(root) {
    root = root || document;
    var nodes = root.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute('data-i18n');
      var val = t(key);
      if (val === key) continue;
      if (el.hasAttribute('data-i18n-html') || /</.test(val)) el.innerHTML = val;
      else el.textContent = val;
    }
    var ph = root.querySelectorAll('[data-i18n-ph]');
    for (var j = 0; j < ph.length; j++) {
      ph[j].setAttribute('placeholder', t(ph[j].getAttribute('data-i18n-ph')));
    }
    document.documentElement.setAttribute('lang', LANG);
    document.body.setAttribute('data-lang', LANG);
  }

  window.I18N = {
    t: t,
    apply: apply,
    get lang() { return LANG; },
    set: function (l) {
      if (l === LANG) return;
      LANG = l;
      apply();
      listeners.forEach(function (fn) { try { fn(LANG); } catch (e) {} });
    },
    onChange: function (fn) { listeners.push(fn); }
  };
})();
