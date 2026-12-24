/* QL System core: storage, accounts, roles and the calculation engine.
   The engine follows the formulas of "QL Template 3 - Full Package" sheet by sheet
   (ITEMS, YIELD TEST, COSTING AUTOMATIC, Sub/Main recipes, RECIPE LINES, INVENTORY,
   FOOD COST, P&L, VARIANCE, MENU ENGINEERING ...). Workspaces start empty. */
(function () {
'use strict';
const QL = window.QL = window.QL || {};

/* ---------- fixed lists (generic lists from the templates, no client data) ---------- */
QL.ALG = ['Gluten','Dairy','Egg','Tree Nuts','Peanut','Fish','Shellfish','Soy','Sesame','Celery','Mustard','Sulphites','Lupin','Molluscs'];
QL.ITEM_CATS = ['Poultry','Meat','Seafood','Dairy & Cheese','Eggs','Vegetables','Fruits','Herbs','Bread & Bakery','Chocolate & Pastry','Oils, Vinegar & Sauces','Spices & Salt','Nuts & Dried Fruit','Dry Goods & Pasta','Frozen & Others','Kitchen supplies'];
QL.SUPPLIES = 'Kitchen supplies';
QL.isSupply = it => !!it && it.cat === QL.SUPPLIES;
QL.isBevLoc = loc => /bar|barista|beverage/i.test(String(loc || ''));
QL.MENU_CATS = ['Starters','Soups','Salads','Mains','Pasta & Risotto','Sides','Desserts','Bakery','Beverages','Others'];
QL.WASTE_REASONS = ['Spoilage / Expired','Over-production','Prep / Trim loss','Cooking error','Dropped / Damaged','Customer return','Other'];
QL.COMP_REASONS = ['Guest recovery / complaint','VIP / Owner','Tasting / Menu trial','Marketing / Influencer','Birthday / Celebration','Other'];
QL.DEPTS = ['Kitchen','Service','Management','Other'];
QL.EXTRA_TYPES = ['Overtime','Bonus','Other'];
QL.UNITS = [['g','Weight',1],['kg','Weight',1000],['mg','Weight',0.001],['oz','Weight',28.3495],['lb','Weight',453.592],['ml','Volume',1],['cl','Volume',10],['dl','Volume',100],['l','Volume',1000],['tsp','Volume',5],['tbsp','Volume',15],['cup (metric)','Volume',250],['cup (US)','Volume',236.588],['fl oz','Volume',29.5735],['pint (US)','Volume',473.176],['quart (US)','Volume',946.353],['gallon (US)','Volume',3785.41]];
QL.DENSITIES = [['Water',1],['Stock / broth',1],['Milk (full fat)',1.03],['Cream 35%',1],['Yogurt',1.04],['Olive oil',0.91],['Vegetable / sunflower oil',0.92],['Butter (melted)',0.91],['Butter (solid)',0.96],['Honey',1.42],['Maple syrup',1.32],['Glucose syrup',1.4],['Soy sauce',1.16],['Vinegar',1.01],['Wine',0.99],['Lemon juice',1.03],['Egg (whole, beaten)',1.03],['Egg white',1.03],['Egg yolk',1.03],['Sugar (granulated)',0.84],['Brown sugar (packed)',0.9],['Icing sugar',0.48],['Flour (all-purpose)',0.51],['Corn starch',0.47],['Cocoa powder',0.36],['Rice (raw)',0.85],['Salt (fine)',1.2],['Baking powder',0.8],['Baking soda',1.15],['Dry yeast',0.6],['Rolled oats',0.38],['Parmesan (grated)',0.42]];
QL.PL_ROWS = [
 ['h','OCCUPANCY & UTILITIES'],['rent','Rent'],['elec','Electricity'],['gen','Generator Subscription'],['water','Water'],['gas','Gas'],['net','Internet & Phone'],
 ['h','OPERATIONS'],['rep','Repairs & Maintenance (from MAINTENANCE)'],['supplies','Kitchen supplies (from INVENTORY)'],['clean','Cleaning & Chemicals'],['pack','Packaging & Takeaway'],['deliv','Delivery App Commissions'],['card','Card & Bank Fees'],['small','Smallwares & Kitchen Equipment'],
 ['h','MARKETING'],['adv','Advertising & Social Media'],
 ['h','ADMINISTRATION'],['acc','Accountant'],['lic','Licences & Permits'],['ins','Insurance'],['tax','Municipality & Taxes'],
 ['h','OTHER EXPENSES (type the name)'],['o1','Other expense 1'],['o2','Other expense 2'],['o3','Other expense 3'],['o4','Other expense 4']
];
QL.EQUIP_KINDS = {chiller:{label:'Chiller / fridge',min:0,max:5},freezer:{label:'Freezer',min:-40,max:-18},hot:{label:'Hot holding',min:63,max:120},display:{label:'Display chiller',min:0,max:5}};
QL.HACCP_TYPES = {
 recv_chill:{label:'Receiving: chilled food',rule:'at or below 5°C',test:t=>t<=5},
 recv_frozen:{label:'Receiving: frozen food',rule:'at or below -18°C',test:t=>t<=-18},
 cook:{label:'Cooking: core temperature',rule:'at least 75°C (or 70°C for 2 minutes)',test:t=>t>=75},
 reheat:{label:'Reheating',rule:'at least 75°C within 2 hours',test:t=>t>=75},
 hot:{label:'Hot holding',rule:'at least 63°C',test:t=>t>=63},
 cold:{label:'Cold holding',rule:'at or below 5°C',test:t=>t<=5},
 cool:{label:'Cooling (2 + 4 hours)',rule:'from 60°C to 21°C within 2 h, then to 5°C within 4 more hours',test:(t,r)=>{const a=num(r.t2),b=num(r.t6);return a!=null&&b!=null?(a<=21&&b<=5):null}}
};
QL.CHECKS = {
 open:['Hand-wash stations ready: soap, paper towels, hot water','Staff fit to work: no vomiting, diarrhoea, fever or open wounds reported','Clean uniforms, hair covered, no jewellery','Fridge and freezer temperatures checked and recorded','Sanitiser made up at the right strength, test strip checked','Probe thermometer clean and checked (ice water 0°C, boiling 100°C)','Work surfaces and boards cleaned and sanitised','No signs of pests (droppings, insects, gnawing)','Use-by dates and labels checked, first in first out','Raw and ready-to-eat food stored apart, raw at the bottom'],
 close:['All food covered, labelled and dated','Leftovers cooled fast and stored, or thrown away','Hot holding food thrown away or chilled correctly','Fridge and freezer doors closed, temperatures recorded','Floors, drains and grease traps cleaned','Bins emptied and cleaned','Equipment cleaned and switched off, gas off','Cleaning schedule signed for today','Doors and windows closed against pests']
};

/* ---------- roles ---------- */
QL.ROLES = {owner:'Owner',gm:'General Manager',exec:'Executive Chef',head:'Head Chef',sous:'Sous Chef',pm:'Purchasing Manager'};
QL.USER_ROLES = ['gm','exec','head','sous','pm'];
QL.MAX_USERS = 5;
const PERM = {alldept:['owner','gm','exec'],pl:['owner','gm','exec'],labour:['owner','gm','exec'],del:['owner','exec','head'],users:['owner'],billing:['owner'],settings:['owner','gm','exec']};
QL.can = (role, what) => (PERM[what] || []).includes(role);

/* ---------- helpers ---------- */
const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
const N = v => num(v) || 0;
QL.num = num; QL.N = N;
QL.uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
QL.today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
QL.thisMonth = () => QL.today().slice(0, 7);
const dim = (y, m) => new Date(y, m, 0).getDate();
QL.monthBounds = mo => { const [y, m] = mo.split('-').map(Number); return {from: mo + '-01', to: mo + '-' + String(dim(y, m)).padStart(2, '0'), days: dim(y, m), y, m}; };
QL.addMonths = (mo, k) => { let [y, m] = mo.split('-').map(Number); m += k; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + String(m).padStart(2, '0'); };
const dayN = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5);
QL.dayN = dayN;
QL.addDays = (d, n) => new Date((dayN(d) + n) * 864e5).toISOString().slice(0, 10);

/* browser storage, with an in-memory fallback where the browser blocks it (data then lasts until the page closes) */
const MEM = {};
let canLS = false; try { localStorage.setItem('qls-test', '1'); localStorage.removeItem('qls-test'); canLS = true; } catch (e) {}
const LS = QL.LS = {
 get(k) { try { const v = canLS ? localStorage.getItem(k) : MEM[k]; return v == null ? null : JSON.parse(v); } catch (e) { return null; } },
 set(k, v) { const s = JSON.stringify(v); if (!canLS) { MEM[k] = s; return true; } try { localStorage.setItem(k, s); return true; } catch (e) { return false; } },
 del(k) { if (!canLS) { delete MEM[k]; return; } try { localStorage.removeItem(k); } catch (e) {} }
};

/* ---------- accounts (preview: kept in this browser; see SYSTEM.md for the live backend) ---------- */
const AKEY = 'qls-accounts-v1', SKEY = 'qls-session-v1';
QL.accounts = () => LS.get(AKEY) || {restaurants: {}};
QL.saveAccounts = a => LS.set(AKEY, a);
/* the test activate button is gone: accounts it opened go back to waiting for payment */
(() => { const a = QL.accounts(); let ch = false; Object.values(a.restaurants || {}).forEach(r => { if (r.activatedBy === 'preview') { r.status = 'pending'; delete r.activatedAt; delete r.activatedBy; ch = true; } }); if (ch) QL.saveAccounts(a); })();
async function hash(s) {
 const str = 'ql-preview:' + s;
 try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
 catch (e) { let h = 5381; for (const c of str) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'x' + (h >>> 0).toString(16); }
}
QL.hash = hash;
QL.findUser = (email, a = QL.accounts()) => {
 email = String(email || '').trim().toLowerCase();
 for (const r of Object.values(a.restaurants)) {
  if (r.owner.email.toLowerCase() === email) return {r, u: r.owner};
  const u = (r.users || []).find(x => x.email.toLowerCase() === email);
  if (u) return {r, u};
 }
 return null;
};
QL.session = () => LS.get(SKEY);
QL.setSession = s => s ? LS.set(SKEY, s) : LS.del(SKEY);

QL.CUISINES = {lebanese: {label: 'Lebanese restaurant', book: 'Lebanese'}, french: {label: 'French restaurant', book: 'French'}, mediterranean: {label: 'Greek restaurant', book: 'Greek'}, italian: {label: 'Italian restaurant', book: 'Italian'}, turkish: {label: 'Turkish restaurant', book: 'Turkish'}, coffee: {label: 'Coffee shop / bites / bistro', book: 'Coffee & Bistro'}};
QL.signup = async ({name, restaurant, phone, email, pass, plan, cuisine, country}) => {
 const a = QL.accounts(), f = QL.findUser(email, a);
 /* an account that has not paid yet can sign up again: the new details replace it */
 if (f) { if (f.r.status === 'active' || f.u.id !== 'owner') throw new Error('exists'); delete a.restaurants[f.r.id]; LS.del('qls-ws-' + f.r.id); }
 const rid = 'r' + Date.now().toString(36);
 a.restaurants[rid] = {id: rid, name: restaurant, plan: plan || 'monthly', cuisine: QL.CUISINES[cuisine] ? cuisine : 'lebanese', status: 'pending', created: Date.now(),
  owner: {id: 'owner', name, email: email.trim(), phone: phone || '', role: 'owner', pass: await hash(pass)}, users: [], logins: [], outbox: []};
 QL.saveAccounts(a);
 { const ws = QL.blankWS(); ws.settings.country = country === 'LB' ? 'LB' : 'QA'; LS.set('qls-ws-' + rid, ws); }
 QL.recordLogin(rid, 'owner');
 QL.setSession({rid, uid: 'owner'});
 return rid;
};
QL.login = async (email, pass) => {
 const a = QL.accounts(), f = QL.findUser(email, a);
 if (!f || f.u.pass !== await hash(pass)) throw new Error('bad');
 QL.setSession({rid: f.r.id, uid: f.u.id});
 QL.recordLogin(f.r.id, f.u.id);
 return f;
};
/* Every login is logged, and an email to the owner is queued. The live server sends it
   (QL.backend.notifyLogin); this static preview only lists it under Users. */
QL.recordLogin = (rid, uid) => {
 const a = QL.accounts(), r = a.restaurants[rid]; if (!r) return;
 const u = uid === 'owner' ? r.owner : (r.users || []).find(x => x.id === uid); if (!u) return;
 const at = new Date().toISOString();
 r.logins = [{uid, name: u.name, role: u.role, at}, ...(r.logins || [])].slice(0, 300);
 const mail = {to: r.owner.email, at, subject: `New login to ${r.name}`, body: `${u.name} (${QL.ROLES[u.role]}) logged in to ${r.name} on ${new Date(at).toLocaleString()}.`};
 r.outbox = [mail, ...(r.outbox || [])].slice(0, 300);
 QL.saveAccounts(a);
 if (QL.backend && typeof QL.backend.notifyLogin === 'function') { try { QL.backend.notifyLogin(mail); } catch (e) {} }
};
QL.current = () => {
 const s = QL.session(); if (!s) return null;
 if (s.rid === 'demo') return {r: QL.demoAccount(), u: QL.demoAccount().owner, demo: true};
 const r = QL.accounts().restaurants[s.rid]; if (!r) return null;
 const u = s.uid === 'owner' ? r.owner : (r.users || []).find(x => x.id === s.uid);
 return u ? {r, u} : null;
};
QL.demoAccount = () => ({id: 'demo', name: 'Sample kitchen (demo)', plan: 'demo', status: 'active', demo: true, owner: {id: 'owner', name: 'Demo user', email: 'demo@hospitalityql.com', role: 'owner'}, users: [], logins: [], outbox: []});
QL.updateRestaurant = (rid, fn) => { const a = QL.accounts(), r = a.restaurants[rid]; if (!r) return; fn(r); QL.saveAccounts(a); };

/* ---------- workspace ---------- */
QL.blankWS = () => ({
 v: 1,
 settings: {currency: 'USD', month: QL.thisMonth(), alert: 0.05, varLimit: 0.02, pop: 0.7,
  itemCats: [...QL.ITEM_CATS], locations: ['Main Kitchen', 'Bar', 'Barista'], monthlyHours: 208, breakMin: 30, labourTarget: 0.3, leaveDays: 21, country: 'QA', fsLimits: {}, menuCats: [...QL.MENU_CATS], wasteReasons: [...QL.WASTE_REASONS], compReasons: [...QL.COMP_REASONS],
  pmName: '', pmEmail: '', pmPhone: '', posSystem: '', posAliases: {}, posMap: {}},
 items: [], suppliers: [], subs: [], mains: [],
 purchases: [], sales: [], waste: [], comps: [], staff: [], extras: [],
 inv: {}, actual: {}, pl: {},
 conv: [{id: QL.uid(), ing: 'Olive oil', qty: 1, from: 'l', to: 'g'}, {id: QL.uid(), ing: 'Flour (all-purpose)', qty: 2, from: 'cup (US)', to: 'g'}, {id: QL.uid(), ing: 'Milk (full fat)', qty: 500, from: 'g', to: 'ml'}],
 dens: QL.DENSITIES.map(([ing, d]) => ({id: QL.uid(), ing, d, link: '', note: ''})),
 orders: [], grn: [], credits: [],
 equip: [{id: QL.uid(), name: 'Fridge 1', kind: 'chiller'}, {id: QL.uid(), name: 'Freezer 1', kind: 'freezer'}],
 repairs: [], maint: [], transfers: [],
 temps: [], checks: {}, haccp: [], prep: {}, covers: {}, events: [], rota: {}, leave: [], tasks: [], batches: [], fsLog: {}, cleanLog: {}, sops: {}, certs: [], sickCerts: [], log: [], seq: {}
});
/* demo: a sample Lebanese restaurant so every screen can be tried hands-on (generic sample data, not a client) */
QL.DEMO_V = 4;
QL.demoWS = () => {
 const W = QL.blankWS(), today = QL.today(), mo = today.slice(0, 7), pm = QL.addMonths(mo, -1);
 let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
 const addD = (d, k) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
 const SUP = [['Sample Poultry Co.', 'poultry'], ['Sample Meats', 'meats'], ['Sample Produce', 'produce'], ['Sample Dairy', 'dairy'], ['Sample Dry Store', 'drystore'], ['Sample Bakery', 'bakery'], ['Sample Coffee Roasters', 'coffee']];
 W.suppliers = SUP.map(([name, k]) => ({id: QL.uid(), name, contact: 'Sales desk (sample)', phone: '', email: 'orders@' + k + '.example'}));
 const IT = {};
 const I = (key, name, sup, cat, unit, price, ap, ep, loc = 'Main Kitchen', alg = []) => { const it = {id: QL.uid(), name, loc, sup, unit, price: Math.round(price * 1.2 * 100) / 100, qty: 1000, cat, ap: ap || '', ep: ep || '', alg: QL.ALG.map(a => alg.includes(a))}; W.items.push(it); IT[key] = it; return it; };
 I('chb', 'Chicken breast', 'Sample Poultry Co.', 'Poultry', 'kg', 9.5, 1000, 920);
 I('cht', 'Chicken thigh, boneless', 'Sample Poultry Co.', 'Poultry', 'kg', 7.5, 1000, 900);
 I('lam', 'Lamb shoulder', 'Sample Meats', 'Meat', 'kg', 16, 1000, 780);
 I('bee', 'Beef mince', 'Sample Meats', 'Meat', 'kg', 11);
 I('chk', 'Chickpeas, dry', 'Sample Dry Store', 'Dry Goods & Pasta', 'kg', 2.2);
 I('tah', 'Tahini', 'Sample Dry Store', 'Oils, Vinegar & Sauces', 'kg', 6, '', '', 'Main Kitchen', ['Sesame']);
 I('lem', 'Lemon', 'Sample Produce', 'Fruits', 'kg', 2.5, 1000, 450);
 I('gar', 'Garlic', 'Sample Produce', 'Vegetables', 'kg', 4, 1000, 850);
 I('tom', 'Tomato', 'Sample Produce', 'Vegetables', 'kg', 1.8, 1000, 950);
 I('cuc', 'Cucumber', 'Sample Produce', 'Vegetables', 'kg', 1.6, 1000, 950);
 I('let', 'Romaine lettuce', 'Sample Produce', 'Vegetables', 'kg', 3, 1000, 750);
 I('pot', 'Potato', 'Sample Produce', 'Vegetables', 'kg', 1.2, 1000, 820);
 I('par', 'Parsley', 'Sample Produce', 'Herbs', 'kg', 5, 1000, 700);
 I('min', 'Mint', 'Sample Produce', 'Herbs', 'kg', 8, 1000, 600);
 I('lemb', 'Lemon (bar)', 'Sample Produce', 'Fruits', 'kg', 2.5, 1000, 450, 'Bar');
 I('minb', 'Mint (bar)', 'Sample Produce', 'Herbs', 'kg', 8, 1000, 600, 'Bar');
 I('brd', 'Arabic bread', 'Sample Bakery', 'Bread & Bakery', 'kg', 2.5, '', '', 'Main Kitchen', ['Gluten']);
 I('oli', 'Olive oil', 'Sample Dry Store', 'Oils, Vinegar & Sauces', 'l', 9);
 I('veg', 'Vegetable oil', 'Sample Dry Store', 'Oils, Vinegar & Sauces', 'l', 3);
 I('sum', 'Sumac', 'Sample Dry Store', 'Spices & Salt', 'kg', 14);
 I('sal', 'Sea salt', 'Sample Dry Store', 'Spices & Salt', 'kg', 1);
 I('but', 'Butter', 'Sample Dairy', 'Dairy & Cheese', 'kg', 8, '', '', 'Main Kitchen', ['Dairy']);
 I('cre', 'Cream 35%', 'Sample Dairy', 'Dairy & Cheese', 'l', 4.5, '', '', 'Main Kitchen', ['Dairy']);
 I('lab', 'Labneh', 'Sample Dairy', 'Dairy & Cheese', 'kg', 6, '', '', 'Main Kitchen', ['Dairy']);
 I('mil', 'Milk, full fat', 'Sample Dairy', 'Dairy & Cheese', 'l', 1.4, '', '', 'Barista', ['Dairy']);
 I('cof', 'Coffee beans', 'Sample Coffee Roasters', 'Frozen & Others', 'kg', 22, '', '', 'Barista');
 W.equip.push({id: QL.uid(), name: 'Hot holding cabinet', kind: 'hot'}, {id: QL.uid(), name: 'Bar fridge', kind: 'chiller'});
 const SB = {};
 const sub = (key, name, cooked, lines, steps, loc = 'Main Kitchen') => { const s = {id: QL.uid(), name, loc, serv: 1, price: '', cooked, lines: lines.map(([k, q]) => ({r: (IT[k] ? 'I:' + IT[k].id : 'S:' + SB[k].id), q})), photo: '', steps}; W.subs.push(s); SB[key] = s; return s; };
 sub('hum', 'Hummus base', 1200, [['chk', 400], ['tah', 150], ['lem', 80], ['gar', 15], ['oli', 40], ['sal', 8]], 'Soak the chickpeas overnight and cook until very soft.\nBlend with tahini, lemon juice, garlic and salt until smooth.\nCool fast and keep at 5°C or below.');
 sub('tou', 'Garlic toum', 1100, [['gar', 200], ['veg', 800], ['lem', 100], ['sal', 10]], 'Blend the garlic and salt to a paste.\nAdd the oil slowly with the lemon juice until it turns white and thick.');
 sub('mas', 'Mashed potato', 1100, [['pot', 1000], ['but', 100], ['cre', 150], ['sal', 10]], 'Peel and boil the potatoes until soft.\nDrain, mash with hot cream and butter.\nSeason with salt.');
 sub('sha', 'Chicken shawarma, marinated and roasted', 750, [['cht', 1000], ['gar', 30], ['lem', 60], ['oli', 50], ['sum', 10], ['sal', 15]], 'Marinate the thighs for 12 hours.\nRoast at 200°C to 75°C core.\nSlice and keep hot at 63°C or above.');
 sub('fdr', 'Fattoush dressing', 540, [['oli', 300], ['lem', 200], ['sum', 20], ['sal', 10], ['gar', 10]], 'Whisk everything together. Keep chilled for up to 3 days.');
 const MN = {};
 const main = (key, name, cat, price, lines, steps, loc = 'Main Kitchen') => { const m = {id: QL.uid(), name, loc, serv: 1, price, target: 0.3, cat, lines: lines.map(([k, q]) => ({r: (IT[k] ? 'I:' + IT[k].id : 'S:' + SB[k].id), q})), photo: '', steps}; W.mains.push(m); MN[key] = m; return m; };
 main('hum', 'Hummus', 'Starters', 7, [['hum', 220], ['oli', 10], ['par', 5], ['brd', 60]], 'Spread the hummus in a bowl, finish with olive oil and parsley. Serve with warm bread.');
 main('lab', 'Labneh with mint', 'Starters', 6, [['lab', 150], ['oli', 15], ['min', 3], ['brd', 50]], 'Spread the labneh, add olive oil and dried mint. Serve with bread.');
 main('fat', 'Fattoush', 'Salads', 8, [['tom', 90], ['cuc', 80], ['let', 80], ['par', 15], ['brd', 40], ['fdr', 50], ['sum', 2]], 'Toss the vegetables with the dressing. Top with toasted bread and sumac.');
 main('sha', 'Chicken shawarma plate', 'Mains', 14, [['sha', 200], ['tou', 40], ['pot', 150], ['veg', 20], ['brd', 60], ['tom', 30]], 'Plate the shawarma with fries, toum, pickles and bread.');
 main('grl', 'Mixed grill', 'Mains', 22, [['lam', 180], ['chb', 120], ['bee', 100], ['tou', 30], ['brd', 60], ['tom', 40], ['sal', 3]], 'Grill the lamb, chicken and kafta to order. Serve with toum, grilled tomato and bread.');
 main('rch', 'Roast chicken with mash', 'Mains', 18, [['chb', 220], ['mas', 180], ['but', 10], ['sal', 2]], 'Season the chicken and roast at 200°C to 75°C core.\nRest 5 minutes.\nPlate with warm mash.');
 main('flw', 'Flat white', 'Beverages', 4.5, [['cof', 18], ['mil', 180]], 'Double espresso with steamed milk.', 'Barista');
 main('lmn', 'Lemon and mint', 'Beverages', 4, [['lemb', 120], ['minb', 6]], 'Blend lemon juice, mint and ice.', 'Bar');
 /* sales: last month to today, by hour */
 const BASE = {hum: 28, lab: 11, fat: 22, sha: 38, grl: 15, rch: 13, flw: 30, lmn: 24};
 const HRS = [['12:30', .2], ['13:30', .25], ['19:30', .25], ['20:30', .3]];
 const use = {};
 const useRef = (ref, g) => { const id = ref.slice(2); if (ref[0] === 'I') { use[id] = (use[id] || 0) + g; return; } const s = W.subs.find(x => x.id === id), raw = s.lines.reduce((t, l) => t + l.q, 0), k = g / (s.cooked || raw); s.lines.forEach(l => useRef(l.r, l.q * k)); };
 const daily = {};
 for (let d = pm + '-01'; d <= today; d = addD(d, 1)) {
  const wd = new Date(d + 'T00:00:00Z').getUTCDay(), f = (wd === 5 || wd === 6) ? 1.3 : 1; let cov = 0;
  Object.entries(BASE).forEach(([k, b]) => { const n = Math.max(1, Math.round(b * f * (0.8 + rnd() * 0.4))); cov += n; let left = n;
   HRS.forEach(([h, s], i) => { const q = i === HRS.length - 1 ? left : Math.round(n * s); left -= q; if (q > 0) W.sales.push({id: QL.uid(), date: d, time: h, dish: MN[k].id, qty: q, src: 'manual'}); });
   MN[k].lines.forEach(l => useRef(l.r, l.q * n)); });
  W.covers[d] = Math.round(cov / 2.4);
  daily[d] = Object.assign({}, use); Object.keys(use).forEach(x => delete use[x]);
 }
 /* purchases: every 3 days, enough for the next 3 days, with invoice numbers */
 const bySup = {}; W.items.forEach(i => (bySup[i.sup] = bySup[i.sup] || []).push(i));
 let inv = 1000;
 for (let d = pm + '-01'; d <= today; d = addD(d, 3)) {
  Object.entries(bySup).forEach(([sup, its]) => { const no = 'INV-' + (++inv); its.forEach(it => {
   let g = 0; for (let k = 0; k < 3; k++) { const dd = addD(d, k); if (daily[dd]) g += daily[dd][it.id] || 0; else g += (daily[today] || {})[it.id] || 0; }
   const y = it.ap && it.ep ? it.ep / it.ap : 1, units = Math.ceil(g / y / it.qty * 1.04 * 2) / 2; if (units <= 0) return;
   const rise = it.name === 'Lemon' && d >= mo + '-10' ? 3.6 : it.name === 'Lamb shoulder' && d >= mo + '-13' ? 20.5 : '';
   W.purchases.push({id: QL.uid(), date: d, inv: no, item: it.id, qty: units, price: rise, src: 'manual'}); }); });
 }
 /* inventory: last month counted, this month opening and par */
 const avg = id => { let g = 0, n = 0; Object.values(daily).forEach(u => { g += u[id] || 0; n++; }); return n ? g / n : 0; };
 W.inv[pm] = {}; W.inv[mo] = {};
 W.items.forEach((it, k) => { const y = it.ap && it.ep ? it.ep / it.ap : 1, perDay = avg(it.id) / y / it.qty;
  W.inv[pm][it.id] = {open: Math.round(perDay * 3 * 100) / 100};
  W.inv[mo][it.id] = {open: Math.round(perDay * 2.8 * 100) / 100, par: Math.round(perDay * (k % 3 ? 3 : 6) * 2) / 2 || 1}; });
 /* purchasing, receiving, credit note */
 const prod = 'Sample Produce', pit = bySup[prod];
 const o1 = {id: QL.uid(), no: 'PO-0001', date: addD(today, -4), deliver: addD(today, -3), sup: prod, note: '', lines: pit.slice(0, 5).map(i => ({item: i.id, qty: 10, price: i.price})), status: 'Received', via: 'email', sentAt: addD(today, -4) + 'T09:10:00Z'};
 const dai = bySup['Sample Dairy'];
 const o2 = {id: QL.uid(), no: 'PO-0002', date: addD(today, -1), deliver: addD(today, 1), sup: 'Sample Dairy', note: 'Deliver before 10 AM please.', lines: dai.map(i => ({item: i.id, qty: 6, price: i.price})), status: 'Sent', via: 'wa', sentAt: addD(today, -1) + 'T16:40:00Z'};
 W.orders.push(o1, o2);
 const g1 = {id: QL.uid(), no: 'GRN-0001', order: o1.id, orderNo: o1.no, date: o1.deliver, sup: prod, inv: 'SP-55210', dn: 'DN-8841', lines: o1.lines.map((l, k) => ({item: l.item, ordered: l.qty, qty: k === 2 ? 8 : l.qty, price: l.price}))};
 W.grn.push(g1);
 g1.lines.forEach(l => W.purchases.push({id: QL.uid(), date: g1.date, inv: g1.inv, item: l.item, qty: l.qty, price: '', src: 'grn', ref: g1.id}));
 const tomL = g1.lines.find(l => l.item === IT.tom.id) || g1.lines[0];
 const cv = Math.round(2 * tomL.price * 100) / 100;
 W.credits.push({id: QL.uid(), no: 'CN-0001', grn: g1.id, date: g1.date, sup: prod, item: tomL.item, qty: 2, price: tomL.price, value: cv, reason: 'Damaged', note: 'Crushed box (sample)', file: null});
 W.purchases.push({id: QL.uid(), date: g1.date, inv: 'CN-0001', item: tomL.item, qty: -2, price: tomL.price, src: 'cn', ref: g1.id});
 /* wastage and complimentary */
 W.waste.push({id: QL.uid(), date: addD(today, -6), item: IT.let.id, g: 1200, type: 'RAW', reason: 'Spoilage / Expired', notes: ''}, {id: QL.uid(), date: addD(today, -2), item: 'S:' + SB.hum.id, g: 900, type: 'PREPARED', reason: 'Over-production', notes: ''}, {id: QL.uid(), date: addD(today, -1), item: IT.chb.id, g: 400, type: 'RAW', reason: 'Prep / Trim loss', notes: ''});
 W.comps.push({id: QL.uid(), date: addD(today, -3), dish: MN.fat.id, qty: 1, reason: 'Guest recovery / complaint', by: 'Floor manager'}, {id: QL.uid(), date: addD(today, -1), dish: MN.grl.id, qty: 2, reason: 'Tasting / Menu trial', by: 'Head Chef'});
 /* staff, rota, leave */
 const ST = [['Head Chef (sample)', 'Head Chef', 'Kitchen', 2400, 150, 300], ['Sous Chef (sample)', 'Sous Chef', 'Kitchen', 1700, 120, 200], ['Chef de Partie (sample)', 'Chef de Partie', 'Kitchen', 1150, 90, 150], ['Commis 1 (sample)', 'Commis', 'Kitchen', 750, 60, 100], ['Commis 2 (sample)', 'Commis', 'Kitchen', 750, 60, 100], ['Steward (sample)', 'Steward', 'Kitchen', 500, 40, 80], ['Waiter 1 (sample)', 'Waiter', 'Service', 800, 60, 100], ['Waiter 2 (sample)', 'Waiter', 'Service', 800, 60, 100], ['Barista (sample)', 'Barista', 'Service', 750, 60, 100]];
 ST.forEach(([name, pos, dept, salary, ss, allow]) => W.staff.push({id: QL.uid(), name, pos, dept, salary, ss, allow, start: '2025-01-01', end: ''}));
 const mon = (() => { const x = new Date(today + 'T00:00:00Z'), w = (x.getUTCDay() + 6) % 7; return addD(today, -w); })();
 for (let wk = -1; wk <= 0; wk++) for (let i = 0; i < 7; i++) { const day = addD(mon, wk * 7 + i); W.rota[day] = {}; W.staff.forEach((s, k) => { if ((i + k) % 7 === 6) return; W.rota[day][s.id] = k % 2 ? '14:00-23:00' : '08:00-17:00'; }); }
 W.leave.push({id: QL.uid(), staff: W.staff[3].id, type: 'Annual', from: addD(today, 4), to: addD(today, 10), note: 'Sample leave'});
 W.extras.push({id: QL.uid(), date: addD(today, -5), emp: 'Sous Chef (sample)', type: (QL.EXTRA_TYPES || ['Overtime'])[0], amount: 120, notes: 'Private event'});
 /* prep list, checks, temperatures, HACCP */
 W.prep[today] = [['Hummus base', 'kg', 8, 3, 'Cold line', 'Commis 1 (sample)', true], ['Garlic toum', 'kg', 3, 1, 'Cold line', 'Commis 1 (sample)', false], ['Chicken shawarma, marinated and roasted', 'kg', 10, 2, 'Hot line', 'Chef de Partie (sample)', false], ['Fattoush dressing', 'l', 2, 0.5, 'Cold line', 'Commis 2 (sample)', true], ['Mashed potato', 'kg', 4, 0, 'Hot line', 'Commis 2 (sample)', false]].map(([what, unit, par, onhand, station, who, done]) => ({id: QL.uid(), what, unit, par, onhand, station, who, done}));
 W.checks[today] = {open: QL.CHECKS.open.map((c, i) => i < QL.CHECKS.open.length - 2), openBy: 'Sous Chef (sample)'};
 W.checks[addD(today, -1)] = {open: QL.CHECKS.open.map(() => true), openBy: 'Sous Chef (sample)', close: QL.CHECKS.close.map(() => true), closeBy: 'Chef de Partie (sample)'};
 [addD(today, -1), today].forEach(d => W.equip.forEach((e, k) => { const t = e.kind === 'freezer' ? -20 : e.kind === 'hot' ? 68 : 3 + (k % 2); W.temps.push({id: QL.uid(), date: d, time: '08:15', unit: e.id, t, by: 'Sous Chef (sample)', action: ''}); }));
 W.temps.push({id: QL.uid(), date: today, time: '15:00', unit: W.equip[0].id, t: 7, by: 'Chef de Partie (sample)', action: 'Door left open. Moved high-risk food to Fridge 2, rechecked at 15:30: 4°C.'});
 W.haccp.push({id: QL.uid(), date: today, time: '11:20', type: 'cook', product: 'Chicken shawarma', t: 78, t2: '', t6: '', by: 'Chef de Partie (sample)', action: ''}, {id: QL.uid(), date: addD(today, -1), time: '16:00', type: 'cool', product: 'Hummus base', t: 60, t2: 19, t6: 4, by: 'Commis 1 (sample)', action: ''}, {id: QL.uid(), date: addD(today, -1), time: '09:05', type: 'recv_chill', product: 'Labneh (Sample Dairy)', t: 4, t2: '', t6: '', by: 'Sous Chef (sample)', action: ''});
 /* event */
 W.events.push({id: QL.uid(), style: 'buffet', venue: 'Private villa (sample)', name: 'Family lunch for 60 (sample)', date: addD(today, 9), guests: 60, target: 0.3, price: '', lines: [MN.hum, MN.fat, MN.sha, MN.grl].map(m => ({id: QL.uid(), dish: m.id, course: '', per: '', portions: ''}))});
 /* tasks and production batches */
 W.tasks = [['Check the dairy delivery and its temperature', 'Receiving', 'Sous Chef (sample)', '09:30', 'once', false], ['Label and date all prep from yesterday', 'Cold line', 'Commis 1 (sample)', '10:00', 'daily', true], ['Deep clean the grill', 'Hot line', 'Steward (sample)', '16:00', 'daily', false], ['Count the bar stock', 'Bar', 'Barista (sample)', '22:30', 'once', false], ['Update the specials board', 'Pass', 'Head Chef (sample)', '11:30', 'once', false]].map(([title, station, who, due, rep, done]) => ({id: QL.uid(), title, station, who, due, rep, date: today, doneOn: done ? {[today]: true} : {}}));
 W.batches = [[addD(today, -1), 'hum', 2, 'Commis 1 (sample)'], [addD(today, -1), 'tou', 1, 'Commis 1 (sample)'], [today, 'sha', 3, 'Chef de Partie (sample)']].map(([date, k, n, by], i) => ({id: QL.uid(), no: 'LOT-' + String(i + 1).padStart(4, '0'), date, sub: SB[k].id, n, by, useBy: addD(date, 3), note: ''}));
 W.log = [{t: addD(today, -11) + 'T10:12:00Z', user: 'Head Chef (sample) (Head Chef)', screen: 'Items', item: 'Lemon', field: 'price', before: 2.2, after: 2.5}, {t: addD(today, -7) + 'T15:40:00Z', user: 'Demo user (Owner)', screen: 'Main recipes', item: 'Mixed grill', field: 'price', before: 20, after: 22}];
 W.seq = {po: 2, grn: 1, cn: 1, lot: W.batches.length};
 W.settings.pmName = 'Purchasing (sample)'; W.settings.pmEmail = 'purchasing@restaurant.example';
 W.demoV = QL.DEMO_V;
 return W;
};

/* ---------- departments: a workspace narrowed to some locations (Kitchen, Bar, Barista) ---------- */
QL.locOf = (W, x) => (x && x.loc) || ((W.settings && W.settings.locations) || ['Main Kitchen'])[0];
QL.deptView = (W, pred) => {
 if (typeof pred === 'string') { const d = pred; pred = l => l === d; }
 const items = W.items.filter(i => pred(QL.locOf(W, i))), iid = new Set(items.map(i => i.id));
 const mains = W.mains.filter(m => pred(QL.locOf(W, m))), mid = new Set(mains.map(m => m.id));
 const subs = W.subs.filter(s => pred(QL.locOf(W, s))), sid = new Set(subs.map(s => s.id));
 const okW = w => { const r = String(w.item); return r.startsWith('S:') ? sid.has(r.slice(2)) : r.startsWith('M:') ? mid.has(r.slice(2)) : iid.has(r); };
 return {...W, items, mains, subs, sales: W.sales.filter(s => mid.has(s.dish)), comps: W.comps.filter(c => mid.has(c.dish)), purchases: W.purchases.filter(p => iid.has(p.item)), waste: W.waste.filter(okW),
  orders: W.orders.filter(o => !(o.lines || []).length || o.lines.some(l => iid.has(l.item))), grn: W.grn.filter(g => !(g.lines || []).length || g.lines.some(l => iid.has(l.item))), credits: W.credits.filter(c => iid.has(c.item)), batches: (W.batches || []).filter(b => sid.has(b.sub)), deptOf: pred};
};

/* ---------- engine ---------- */
QL.engine = function (W, opts = {}) {
 const st = W.settings, mo = opts.month || st.month, B = QL.monthBounds(mo);
 const inM = d => d && d >= B.from && d <= B.to;
 const E = {W, mo, B, inM};
 const itemBy = E.itemBy = Object.fromEntries(W.items.map(i => [i.id, i]));
 const subBy = E.subBy = Object.fromEntries(W.subs.map(s => [s.id, s]));
 const mainBy = E.mainBy = Object.fromEntries(W.mains.map(m => [m.id, m]));

 /* purchases in entry order sorted by date (template: last row wins) */
 const P = W.purchases.map((p, i) => ({p, i})).sort((a, b) => a.p.date < b.p.date ? -1 : a.p.date > b.p.date ? 1 : a.i - b.i).map(x => x.p);
 E.purchasesSorted = P;
 const lastInv = {}, prevInv = {};
 P.forEach(p => { if (num(p.price) != null && p.src !== 'cn' && p.src !== 'tr') { if (lastInv[p.item] != null) prevInv[p.item] = lastInv[p.item]; lastInv[p.item] = +p.price; } });
 E.prevInv = prevInv;

 /* ITEMS + YIELD TEST + COSTING AUTOMATIC */
 const IC = E.ic = {};
 W.items.forEach(i => {
  const last = lastInv[i.id] != null ? lastInv[i.id] : null;
  const cur = last > 0 ? last : N(i.price);
  const apG = N(i.qty) > 0 ? cur / i.qty : 0;
  const yld = N(i.ap) > 0 ? N(i.ep) / i.ap : 1;
  const epG = yld > 0 ? apG / yld : apG;
  /* price change: the last invoice against the invoice before it (or the price before the last update in ITEMS) */
  const ref = prevInv[i.id] != null ? prevInv[i.id] : (num(i.prevPrice) != null ? +i.prevPrice : N(i.price));
  const chg = (last != null && ref) ? last / ref - 1 : null;
  IC[i.id] = {last, cur, apG, yld, waste: 1 - yld, epG, epKg: epG * 1000, chg, ref};
 });

 /* Sub recipes (levelled, no circular references) */
 const SC = E.sc = {};
 const costG = (ref, seen) => { const t = ref.slice(0, 1), id = ref.slice(2); if (t === 'I') return IC[id] ? IC[id].epG : 0; const s = subBy[id]; return s ? subCalc(s, seen).perG : 0; };
 const algOf = (ref, seen) => { const t = ref.slice(0, 1), id = ref.slice(2); if (t === 'I') { const it = itemBy[id]; return it ? QL.ALG.filter((a, k) => it.alg && it.alg[k]) : []; } const s = subBy[id]; return s ? subCalc(s, seen).alg : []; };
 function subCalc(s, seen = new Set()) {
  if (SC[s.id]) return SC[s.id];
  if (seen.has(s.id)) return {total: 0, raw: 0, out: 0, perG: 0, perServ: 0, fc: 0, alg: [], lines: []};
  const ns = new Set(seen); ns.add(s.id);
  const lines = (s.lines || []).map(l => { const g = costG(l.r, ns); return {r: l.r, q: N(l.q), g, cost: N(l.q) * g}; });
  const total = lines.reduce((t, l) => t + l.cost, 0), raw = lines.reduce((t, l) => t + l.q, 0);
  const out = N(s.cooked) > 0 ? N(s.cooked) : raw;
  const alg = [...new Set((s.lines || []).flatMap(l => algOf(l.r, ns)))];
  const perServ = N(s.serv) > 0 ? total / s.serv : 0;
  const res = {total, raw, out, perG: out > 0 ? total / out : 0, perServ, fc: N(s.price) > 0 ? perServ / s.price : 0, alg: QL.ALG.filter(a => alg.includes(a)), lines, yieldPct: raw > 0 ? out / raw : 1};
  if (!seen.size) SC[s.id] = res;
  return res;
 }
 W.subs.forEach(s => subCalc(s));
 E.subCalc = s => SC[s.id] || subCalc(s);
 E.costG = r => costG(r, new Set());
 E.refName = r => { const id = r.slice(2); return r[0] === 'I' ? (itemBy[id] ? itemBy[id].name : '?') : (subBy[id] ? subBy[id].name : '?'); };
 E.refUnit = r => r[0] === 'I' && itemBy[r.slice(2)] ? itemBy[r.slice(2)].unit : 'g';

 /* Main recipes */
 const MC = E.mc = {};
 W.mains.forEach(m => {
  const lines = (m.lines || []).map(l => { const g = costG(l.r, new Set()); return {r: l.r, q: N(l.q), g, cost: N(l.q) * g}; });
  const total = lines.reduce((t, l) => t + l.cost, 0);
  const cps = N(m.serv) > 0 ? total / m.serv : 0;
  const fc = N(m.price) > 0 ? cps / m.price : 0;
  const alg = [...new Set((m.lines || []).flatMap(l => algOf(l.r, new Set())))];
  MC[m.id] = {lines, total, cps, fc, sugg: N(m.target) > 0 && cps > 0 ? cps / m.target : null, over: N(m.target) > 0 && N(m.price) > 0 && fc > m.target, alg: QL.ALG.filter(a => alg.includes(a))};
 });

 /* RECIPE LINES: explode dishes sold + comps into raw grams for a period */
 E.explode = (from, to) => {
  const drv = {};
  W.sales.forEach(s => { if (s.date >= from && s.date <= to) drv[s.dish] = (drv[s.dish] || 0) + N(s.qty); });
  W.comps.forEach(c => { if (c.date >= from && c.date <= to) drv[c.dish] = (drv[c.dish] || 0) + N(c.qty); });
  const use = {}, subUse = {}, rows = [];
  const add = (ref, g, depth) => {
   if (depth > 8 || !g) return;
   const id = ref.slice(2);
   if (ref[0] === 'I') { use[id] = (use[id] || 0) + g; return; }
   const s = subBy[id]; if (!s) return;
   subUse[id] = (subUse[id] || 0) + g;
   const out = E.subCalc(s).out; if (!(out > 0)) return;
   (s.lines || []).forEach(l => add(l.r, N(l.q) * g / out, depth + 1));
  };
  W.mains.forEach(m => {
   const d = drv[m.id] || 0, div = Math.max(1, N(m.serv));
   (m.lines || []).forEach(l => { rows.push({recipe: m.name, kind: 'main', div, ing: E.refName(l.r), r: l.r, per: N(l.q) / div, drv: d, use: N(l.q) / div * d}); if (d) add(l.r, N(l.q) / div * d, 0); });
  });
  W.subs.forEach(s => { const out = E.subCalc(s).out, d = subUse[s.id] || 0; (s.lines || []).forEach(l => rows.push({recipe: s.name, kind: 'sub', div: out, ing: E.refName(l.r), r: l.r, per: out > 0 ? N(l.q) / out : 0, drv: d, use: out > 0 ? N(l.q) / out * d : 0})); });
  return {drv, use, subUse, rows};
 };
 const X = E.x = E.explode(B.from, B.to);

 /* month logs */
 E.purchM = W.purchases.filter(p => inM(p.date));
 E.unitPriceUsed = p => num(p.price) != null ? +p.price : (IC[p.item] ? IC[p.item].cur : 0);
 E.purchTotal = p => num(p.qty) == null ? 0 : +p.qty * E.unitPriceUsed(p);
 E.purchMonthTotal = E.purchM.reduce((t, p) => t + E.purchTotal(p), 0);
 const purchQty = {}; E.purchM.forEach(p => purchQty[p.item] = (purchQty[p.item] || 0) + N(p.qty));
 E.wasteCostG = w => {
  if (String(w.item).startsWith('S:')) { const s = subBy[w.item.slice(2)]; return s ? E.subCalc(s).perG : 0; }
  if (String(w.item).startsWith('M:')) { const m = MC[w.item.slice(2)]; return m ? m.cps : 0; }
  const c = IC[w.item]; if (!c) return 0; return w.type === 'PREPARED' ? c.epG : c.apG;
 };
 E.wasteCost = w => N(w.g) * E.wasteCostG(w);
 E.wasteM = W.waste.filter(w => inM(w.date));
 E.wasteMonthTotal = E.wasteM.reduce((t, w) => t + E.wasteCost(w), 0);
 const wasteByItem = {}, wasteG = {};
 E.wasteM.forEach(w => { wasteByItem[w.item] = (wasteByItem[w.item] || 0) + E.wasteCost(w); const k = w.item + '|' + (w.type === 'PREPARED' ? 'P' : 'R'); wasteG[k] = (wasteG[k] || 0) + N(w.g); });
 E.wasteByItem = wasteByItem;
 /* wasted sub recipes (grams) and dishes (portions) come off their ingredients' stock, through the recipes */
 const addUse = (use, ref, g, depth) => { if (depth > 8 || !g) return; const id = ref.slice(2); if (ref[0] === 'I') { use[id] = (use[id] || 0) + g; return; } const s = subBy[id]; if (!s) return; const out = E.subCalc(s).out; if (!(out > 0)) return; (s.lines || []).forEach(l => addUse(use, l.r, N(l.q) * g / out, depth + 1)); };
 E.wasteExplode = list => { const use = {}; list.forEach(w => { const r = String(w.item); if (r.startsWith('S:')) addUse(use, r, N(w.g), 0); else if (r.startsWith('M:')) { const m = mainBy[r.slice(2)]; if (!m) return; const div = Math.max(1, N(m.serv)); (m.lines || []).forEach(l => addUse(use, l.r, N(l.q) / div * N(w.g), 0)); } }); return use; };
 const wasteEP = E.wasteEP = E.wasteExplode(E.wasteM);
 E.wasteItemCost = id => (wasteByItem[id] || 0) + (wasteEP[id] || 0) * (IC[id] ? IC[id].epG : 0);
 E.compCostPer = c => MC[c.dish] ? MC[c.dish].cps : 0;
 E.compsM = W.comps.filter(c => inM(c.date));
 E.compsMonthTotal = E.compsM.reduce((t, c) => t + N(c.qty) * E.compCostPer(c), 0);
 E.compsMonthValue = E.compsM.reduce((t, c) => t + N(c.qty) * N(mainBy[c.dish] && mainBy[c.dish].price), 0);
 E.saleValue = s => N(s.qty) * N(mainBy[s.dish] && mainBy[s.dish].price);
 E.salesM = W.sales.filter(s => inM(s.date));

 /* INVENTORY (per month, quantities in purchase unit) */
 E.invMonth = (month) => {
  const ex = month === mo ? E : QL.engine(W, {month, lite: true});
  const rec = W.inv[month] || {};
  const rows = W.items.map(i => {
   const r = rec[i.id] || {}, c = IC[i.id];
   const open = N(r.open), purch = month === mo ? (purchQty[i.id] || 0) : ex.invPurchQty(i.id);
   const useEP = ex.x.use[i.id] || 0, y = c.yld > 0 ? c.yld : 1;
   const rawW = month === mo ? (wasteG[i.id + '|R'] || 0) : ex.wasteGrams(i.id, 'R');
   const prepW = month === mo ? (wasteG[i.id + '|P'] || 0) : ex.wasteGrams(i.id, 'P');
   const wEP = (month === mo ? wasteEP : ex.wasteEP)[i.id] || 0;
   const auto = N(i.qty) > 0 ? Math.round((open + purch - (useEP / y + rawW + prepW / y + wEP / y) / i.qty) * 100) / 100 : Math.round((open + purch) * 100) / 100;
   const counted = r.chk === 'x' && num(r.count) != null;
   const closing = counted ? +r.count : auto;
   const usage = open + purch - closing, uc = c.cur;
   const par = num(r.par);
   const order = par != null && par > 0 && par - closing > 0 ? Math.round((par - closing) * 100) / 100 : null;
   const diff = counted ? +r.count - auto : null;
   return {i, r, sup: QL.isSupply(i), bev: QL.isBevLoc(QL.locOf(W, i)), open, purch, closing, usage, uc, usageCost: usage * uc, closeVal: closing * uc, openVal: open * uc, par, order, auto, chk: r.chk || '', count: r.count, diff, diffVal: diff == null ? null : diff * uc, next: closing};
  });
  const sum = k => rows.reduce((t, x) => t + N(x[k]), 0);
  const sumIf = (k, f) => rows.filter(f).reduce((t, x) => t + N(x[k]), 0);
  return {rows, usageCost: sum('usageCost'), usageFood: sumIf('usageCost', x => !x.sup), usageSup: sumIf('usageCost', x => x.sup), closeVal: sum('closeVal'), openVal: sum('openVal'), diffVal: sum('diffVal'), notChecked: rows.filter(x => !x.chk).length, toOrder: rows.filter(x => x.order).length, hasData: !!W.inv[month]};
 };
 E.invPurchQty = id => purchQty[id] || 0;
 E.wasteGrams = (id, t) => wasteG[id + '|' + t] || 0;
 let invCache = null;
 Object.defineProperty(E, 'inv', {get() { return invCache || (invCache = E.invMonth(mo)); }});

 /* RECIPE INDEX + FOOD COST + MENU ENGINEERING (selected month) */
 const qtySold = {}; E.salesM.forEach(s => qtySold[s.dish] = (qtySold[s.dish] || 0) + N(s.qty));
 E.qtySold = qtySold;
 E.foodCost = (() => {
  const act = W.actual[mo] || {}, compQ = {}, wasteQ = {};
  E.compsM.forEach(c => compQ[c.dish] = (compQ[c.dish] || 0) + N(c.qty));
  E.wasteM.forEach(w => { const r = String(w.item); if (r.startsWith('M:')) wasteQ[r.slice(2)] = (wasteQ[r.slice(2)] || 0) + N(w.g); });
  const rows = W.mains.map(m => {
   const c = MC[m.id], q = qtySold[m.id] || 0, price = N(m.price), sales = q * price, theo = q * c.cps;
   const cq = compQ[m.id] || 0, wq = wasteQ[m.id] || 0, compC = cq * c.cps, wasteC = wq * c.cps, theoAll = theo + compC + wasteC;
   const a = num(act[m.id]);
   const cm = price > 0 ? price - c.cps : null;
   return {m, c, q, price, sales, cps: c.cps, theo, theoPct: sales ? theo / sales : null, cq, wq, compC, wasteC, theoAll, theoAllPct: sales ? theoAll / sales : null, act: a, actPct: a != null && sales ? a / sales : null, varV: a != null ? a - theo : null, varP: a != null && sales ? a / sales - theo / sales : null, cm, tm: cm == null ? null : q * cm};
  });
  const totQ = rows.reduce((t, r) => t + r.q, 0), totM = rows.reduce((t, r) => t + N(r.tm), 0);
  const sold = rows.filter(r => r.q > 0).length, avgM = totQ ? totM / totQ : 0;
  rows.forEach(r => {
   r.mix = r.q && totQ ? r.q / totQ : null;
   r.pop = r.mix == null || !sold ? '' : (r.mix >= st.pop / sold ? 'High' : 'Low');
   r.prof = r.cm == null || r.mix == null ? '' : (r.cm >= avgM ? 'High' : 'Low');
   r.cls = !r.pop || !r.prof ? '' : (r.pop === 'High' ? (r.prof === 'High' ? 'STAR' : 'PLOWHORSE') : (r.prof === 'High' ? 'PUZZLE' : 'DOG'));
  });
  const sales = rows.reduce((t, r) => t + r.sales, 0), theo = rows.reduce((t, r) => t + r.theo, 0);
  const actual = E.inv.usageFood, theoAll = theo + E.compsMonthTotal + E.wasteMonthTotal;
  return {rows, totQ, totM, sold, avgM, sales, theo, theoPct: sales ? theo / sales : 0, theoAll, theoAllPct: sales ? theoAll / sales : 0, actual, actPct: sales ? actual / sales : 0, varV: actual - theoAll, varP: (sales ? actual / sales : 0) - (sales ? theoAll / sales : 0),
   waste: E.wasteMonthTotal, wastePct: sales ? E.wasteMonthTotal / sales : 0, varAfterWaste: actual - theo - E.wasteMonthTotal, purch: E.purchMonthTotal, openVal: E.inv.openVal, closeVal: E.inv.closeVal,
   itemActSum: rows.reduce((t, r) => t + N(r.act), 0), comps: E.compsMonthTotal, compsPct: sales ? E.compsMonthTotal / sales : 0, varAfterAll: actual - theo - E.wasteMonthTotal - E.compsMonthTotal};
 })();
 E.menuEng = (() => {
  const rows = E.foodCost.rows.map(r => ({...r, cat: r.m.cat || 'Uncategorized', fcp: r.price > 0 ? r.cps / r.price : null}));
  const byCat = {};
  rows.forEach(r => { const k = r.cat; byCat[k] = byCat[k] || {q: 0, tm: 0, sold: 0, n: 0, sales: 0, theo: 0}; byCat[k].q += r.q; byCat[k].tm += N(r.tm); byCat[k].sales += r.sales; byCat[k].theo += r.theo; byCat[k].n++; if (r.q > 0) byCat[k].sold++; });
  rows.forEach(r => {
   const c = byCat[r.cat];
   r.cmix = c.q ? r.q / c.q : null; r.cavg = c.q ? c.tm / c.q : null;
   r.cpop = r.cmix == null || !c.sold ? '' : (r.cmix >= st.pop / c.sold ? 'High' : 'Low');
   r.cprof = r.cm == null || r.cavg == null ? '' : (r.cm >= r.cavg ? 'High' : 'Low');
   r.ccls = !r.cpop || !r.cprof ? '' : (r.cpop === 'High' ? (r.cprof === 'High' ? 'STAR' : 'PLOWHORSE') : (r.cprof === 'High' ? 'PUZZLE' : 'DOG'));
   r.action = {STAR: 'Keep & feature', PLOWHORSE: 'Re-cost / raise price', PUZZLE: 'Promote / reposition', DOG: 'Remove or redo'}[r.ccls] || '';
   r.vsT = r.fcp == null || !N(r.m.target) ? '' : (r.fcp > r.m.target ? 'OVER' : 'OK');
  });
  return {rows, byCat};
 })();

 /* PRICE ALERTS + PRICE HISTORY */
 E.alerts = W.items.filter(i => IC[i.id].chg != null && Math.abs(IC[i.id].chg) > st.alert);
 E.history = (() => {
  const prev = {}, out = [];
  P.forEach(p => {
   if (p.src === 'cn' || num(p.price) == null) return;
   const it = itemBy[p.item]; if (!it) return;
   const before = prev[p.item] != null ? prev[p.item] : (num(it.price0) != null ? +it.price0 : N(it.price));
   if (before && Math.abs(+p.price / before - 1) > 0.00001) out.push({p, it, before, after: +p.price, chg: +p.price / before - 1, alert: +p.price / before - 1 > st.alert ? 'RISE' : (+p.price / before - 1 < -st.alert ? 'DROP' : '')});
   prev[p.item] = +p.price;
  });
  return out;
 })();
 E.historyM = E.history.filter(h => inM(h.p.date));

 /* VARIANCE per item */
 E.variance = (() => {
  const rows = W.items.map(i => {
   const c = IC[i.id], ir = E.inv.rows.find(x => x.i.id === i.id), useEP = X.use[i.id] || 0;
   const actG = ir ? ir.usage * N(i.qty) : null, theoG = c.yld > 0 ? useEP / c.yld : useEP;
   const actC = ir ? ir.usageCost : null, theoC = useEP * c.epG, v = actC == null ? null : actC - theoC, w = E.wasteItemCost(i.id);
   return {i, actG, theoG, actC, theoC, v, vp: v != null && actC ? v / actC : null, w, unexp: v == null ? null : v - w};
  });
  const s = k => rows.reduce((t, r) => t + N(r[k]), 0);
  return {rows, actC: s('actC'), theoC: s('theoC'), v: s('v'), w: s('w'), unexp: s('unexp'), top: rows.filter(r => r.unexp > 0).sort((a, b) => b.unexp - a.unexp).slice(0, 15)};
 })();

 /* LABOUR */
 E.daysWorked = (s, b = B) => {
  if (!s.name) return 0;
  const end = s.end ? Math.min(dayN(s.end), dayN(b.to)) : dayN(b.to);
  const start = Math.max(s.start ? dayN(s.start) : dayN(b.from), dayN(b.from));
  return Math.max(0, end - start + 1);
 };
 E.pay = (s, b = B) => (N(s.salary) + N(s.ss) + N(s.allow)) * E.daysWorked(s, b) / b.days;
 E.labourMonth = (b = B) => W.staff.reduce((t, s) => t + E.pay(s, b), 0);
 E.extrasIn = b => W.extras.filter(x => x.date >= b.from && x.date <= b.to).reduce((t, x) => t + N(x.amount), 0);
 E.labourTotal = E.labourMonth() + E.extrasIn(B);

 /* P&L (12 months of the bill month's year) */
 E.pnl = (() => {
  const y = B.y, pl = W.pl[y] || {}, M = [...Array(12)].map((_, k) => QL.monthBounds(y + '-' + String(k + 1).padStart(2, '0')));
  const row = key => M.map((_, k) => num((pl[key] || [])[k]));
  const inB = (d, b) => d && d >= b.from && d <= b.to;
  const bevDish = id => QL.isBevLoc(QL.locOf(W, mainBy[id]));
  const food = M.map(b => W.sales.filter(s => inB(s.date, b) && !bevDish(s.dish)).reduce((t, s) => t + E.saleValue(s), 0));
  const bev = M.map(b => W.sales.filter(s => inB(s.date, b) && bevDish(s.dish)).reduce((t, s) => t + E.saleValue(s), 0));
  const oth = row('other').map(N), rev = food.map((f, k) => f + bev[k] + oth[k]);
  const monthKey = k => y + '-' + String(k + 1).padStart(2, '0');
  const invOf = k => monthKey(k) === mo ? E.inv : (!opts.lite && W.inv[monthKey(k)] ? E.invMonth(monthKey(k)) : null);
  /* cost of food, cost of beverage and kitchen supplies: stock used (opening + purchases - closing) from INVENTORY, or purchases where no stock record exists */
  const grp = it => QL.isSupply(it) ? 'sup' : QL.isBevLoc(QL.locOf(W, it)) ? 'bev' : 'food';
  const purchG = g => M.map(b => W.purchases.filter(p => inB(p.date, b) && itemBy[p.item] && grp(itemBy[p.item]) === g).reduce((t, p) => t + E.purchTotal(p), 0));
  const costOf = g => { const pu = purchG(g); return M.map((b, k) => { const iv = invOf(k); return iv ? iv.rows.filter(r => grp(r.i) === g).reduce((t, r) => t + r.usageCost, 0) : pu[k]; }); };
  const purch = M.map(b => W.purchases.filter(p => inB(p.date, b)).reduce((t, p) => t + E.purchTotal(p), 0));
  const fcost = costOf('food'), bcost = costOf('bev'), supc = costOf('sup');
  const after = k => monthKey(k) > mo;
  const lab = key => M.map((b, k) => after(k) ? 0 : W.staff.reduce((t, s) => t + N(s[key]) * E.daysWorked(s, b) / b.days, 0));
  const sal = lab('salary'), ss = lab('ss'), al = lab('allow'), ot = M.map(b => E.extrasIn(b));
  const labour = M.map((b, k) => sal[k] + ss[k] + al[k] + ot[k]);
  const opex = {}; QL.PL_ROWS.forEach(([k]) => { if (k !== 'h') opex[k] = row(k).map(N); });
  opex.rep = M.map(b => (W.repairs || []).filter(r => inB(r.date, b)).reduce((t, r) => t + N(r.cost), 0));
  opex.supplies = supc;
  const opexT = M.map((b, k) => Object.values(opex).reduce((t, a) => t + a[k], 0));
  const gp = rev.map((r, k) => r - fcost[k] - bcost[k]), net = gp.map((g, k) => g - labour[k] - opexT[k]);
  const pct = (a, k) => rev[k] ? a[k] / rev[k] : null;
  return {y, M, food, bev, oth, rev, purch, fcost, bcost, supc, gp, sal, ss, al, ot, labour, opex, opexT, net, prime: fcost.map((f, k) => f + bcost[k] + labour[k]), pct, names: pl.names || {}, mi: B.m - 1};
 })();
 return E;
};
})();
