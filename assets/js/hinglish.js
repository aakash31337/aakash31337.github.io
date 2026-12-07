/* aakash31337 - English to Roman Hinglish, rule based (no model, no network).
   Pipeline per sentence: tokenize, protect technical words, split clauses,
   find the verb group, reorder SVO to SOV, turn prepositions into
   postpositions, build the Hindi verb phrase, translate function words. */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.Hinglish = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------- data */

  var PREP = {
    'in': 'mein', 'on': 'par', 'at': 'par', 'of': 'ka', 'to': 'ko', 'with': 'ke saath',
    'from': 'se', 'by': 'se', 'for': 'ke liye', 'about': 'ke baare mein', 'into': 'mein',
    'through': 'ke zariye', 'via': 'ke zariye', 'over': 'ke upar', 'under': 'ke neeche',
    'between': 'ke beech', 'without': 'ke bina', 'after': 'ke baad', 'before': 'se pehle',
    'during': 'ke dauran', 'against': 'ke khilaaf', 'within': 'ke andar', 'inside': 'ke andar',
    'outside': 'ke bahar', 'using': 'ka use karke', 'as': 'ke roop mein', 'than': 'se',
    'because of': 'ki wajah se', 'due to': 'ki wajah se', 'instead of': 'ke bajay',
    'according to': 'ke mutabiq', 'in front of': 'ke saamne', 'out of': 'mein se',
    'along with': 'ke saath', 'on behalf of': 'ki taraf se', 'in terms of': 'ke hisaab se', 'instead': 'iske bajay', 'such as': 'jaise ki', 'up to': 'tak', 'until': 'tak'
  };

  var CONJ = {
    'and': 'aur', 'but': 'lekin', 'or': 'ya', 'so': 'isliye', 'because': 'kyunki', 'if': 'agar',
    'when': 'jab', 'whenever': 'jab bhi', 'while': 'jabki', 'although': 'halanki', 'though': 'halanki',
    'which': 'jo', 'who': 'jo', 'whereas': 'jabki', 'then': 'toh', 'unless': 'agar nahi', 'once': 'ek baar',
    'however': 'lekin', 'therefore': 'isliye', 'thus': 'isliye', 'otherwise': 'warna', 'whereby': 'jisme'
  };

  var PHRASES = {
    'for example': 'jaise ki', 'for instance': 'jaise ki', 'in this post': 'is post mein',
    'in this article': 'is article mein', 'in this series': 'is series mein', 'in this section': 'is section mein',
    'as well as': 'aur saath mein', 'as well': 'bhi', 'a lot of': 'bahut saare', 'a lot': 'bahut',
    'lots of': 'bahut saare', 'a few': 'kuch', 'a little': 'thoda', 'a bit': 'thoda', 'kind of': 'ek tarah ka',
    'first of all': 'sabse pehle', 'at least': 'kam se kam', 'at first': 'shuru mein', 'right now': 'abhi',
    'keep in mind': 'dhyan rakho', 'make sure': 'pakka karo', 'note that': 'dhyan rakho ki',
    'in other words': 'yaani', 'that is': 'yaani', 'in fact': 'asal mein', 'of course': 'zaahir hai',
    'on the other hand': 'doosri taraf', 'in general': 'aam taur par', 'in the end': 'aakhir mein',
    'so far': 'ab tak', 'as a result': 'nateeje mein', 'for now': 'abhi ke liye', 'by default': 'default roop se',
    'step by step': 'step by step', 'in short': 'mukhtasar mein', 'most of the time': 'zyadatar',
    'all the time': 'hamesha', 'at the same time': 'ek hi samay par', 'every time': 'har baar',
    'one more': 'ek aur', 'no longer': 'ab nahi', 'real world': 'real world', 'real-world': 'real-world',
    'this is why': 'isi wajah se', 'that is why': 'isi wajah se', 'this is how': 'isi tarah', 'there is': '\u0001be', 'there are': '\u0001be', 'there was': '\u0001be', 'there were': '\u0001be'
  };

  var WORDS = {
    'the': '', 'a': '', 'an': '', 'this': 'ye', 'that': 'wo', 'these': 'ye', 'those': 'wo',
    'i': 'main', 'you': 'aap', 'he': 'wo', 'she': 'wo', 'it': 'ye', 'we': 'hum', 'they': 'wo log',
    'me': 'mujhe', 'him': 'use', 'her': 'use', 'us': 'hamein', 'them': 'unhein',
    'my': 'mera', 'your': 'aapka', 'his': 'uska', 'its': 'iska', 'our': 'hamara', 'their': 'unka',
    'what': 'kya', 'why': 'kyun', 'how': 'kaise', 'where': 'kahan', 'who': 'kaun', 'which': 'kaun sa',
    'all': 'saare', 'some': 'kuch', 'many': 'bahut saare', 'much': 'bahut', 'more': 'zyada', 'most': 'zyadatar',
    'less': 'kam', 'few': 'kuch', 'several': 'kai', 'every': 'har', 'each': 'har ek', 'any': 'koi bhi',
    'no': 'koi nahi', 'none': 'koi nahi', 'both': 'dono', 'other': 'dusra', 'another': 'ek aur', 'same': 'same',
    'very': 'bahut', 'really': 'sach mein', 'quite': 'kaafi', 'too': 'bhi', 'also': 'bhi', 'only': 'sirf',
    'just': 'bas', 'even': 'yahan tak ki', 'still': 'ab bhi', 'already': 'pehle se', 'always': 'hamesha',
    'never': 'kabhi nahi', 'often': 'aksar', 'usually': 'aam taur par', 'sometimes': 'kabhi kabhi',
    'again': 'phir se', 'now': 'ab', 'here': 'yahan', 'there': 'wahan', 'first': 'pehle', 'next': 'agla',
    'last': 'aakhri', 'finally': 'aakhir mein', 'later': 'baad mein', 'soon': 'jaldi', 'today': 'aaj',
    'easily': 'aasani se', 'simply': 'seedhe', 'actually': 'asal mein', 'typically': 'aam taur par',
    'directly': 'seedhe', 'automatically': 'apne aap', 'manually': 'manually', 'together': 'saath mein',
    'good': 'achha', 'bad': 'bura', 'new': 'naya', 'old': 'purana', 'big': 'bada', 'small': 'chhota',
    'easy': 'aasan', 'hard': 'mushkil', 'difficult': 'mushkil', 'simple': 'simple', 'important': 'zaroori',
    'different': 'alag', 'whole': 'poora', 'entire': 'poora', 'basic': 'basic', 'main': 'main', 'best': 'sabse achha',
    'better': 'behtar', 'right': 'sahi', 'wrong': 'galat', 'real': 'asli', 'full': 'poora', 'free': 'free',
    'long': 'lamba', 'short': 'chhota', 'high': 'high', 'low': 'low', 'own': 'apna', 'possible': 'mumkin',
    'able': 'able', 'ready': 'taiyaar', 'sure': 'pakka', 'common': 'common', 'public': 'public',
    'way': 'tarika', 'ways': 'tarike', 'thing': 'cheez', 'things': 'cheezein', 'people': 'log',
    'person': 'insaan', 'world': 'duniya', 'work': 'kaam', 'day': 'din', 'name': 'naam', 'reason': 'wajah',
    'question': 'sawaal', 'questions': 'sawaal', 'answer': 'jawab', 'answers': 'jawab', 'idea': 'idea',
    'part': 'hissa', 'parts': 'hisse', 'example': 'example', 'examples': 'examples', 'problem': 'problem',
    'step': 'step', 'steps': 'steps', 'time': 'time', 'case': 'case', 'result': 'result', 'results': 'results',
    'anyone': 'koi bhi', 'everyone': 'sab', 'someone': 'koi', 'everything': 'sab kuch', 'anything': 'kuch bhi', 'nothing': 'kuch nahi', 'then': 'phir', 'yes': 'haan', 'not': 'nahi', 'etc': 'etc', 'please': 'please', 'okay': 'theek hai', 'ok': 'theek hai',
    'is': 'hai', 'are': 'hain', 'was': 'tha', 'were': 'the', 'be': 'ho', 'been': 'hua',
    'before': 'pehle', 'after': 'baad mein', 'with': 'ke saath', 'without': 'ke bina'
  };

  var FEM = ('request file key list query policy library application website page vulnerability function class table ' +
    'memory permission session authentication authorization configuration connection error response command ' +
    'setting password feature technique series story definition line reason rule service database ' +
    'extension header cookie signature chain instance variable condition sentence note tag category ' +
    'direction form image video question vulnerabilities strategy security theory practice').split(' ');

  var VERBS = {
    use: 'use kar', make: 'bana', create: 'create kar', build: 'bana', send: 'bhej', get: 'pa',
    receive: 'receive kar', run: 'run kar', start: 'shuru kar', begin: 'shuru kar', stop: 'rok',
    open: 'khol', close: 'band kar', read: 'padh', write: 'likh', see: 'dekh', look: 'dekh',
    show: 'dikha', find: 'dhoondh', check: 'check kar', test: 'test kar', try: 'koshish kar',
    learn: 'seekh', teach: 'sikha', understand: 'samajh', know: 'jaan', think: 'soch', say: 'bol',
    tell: 'bata', ask: 'pooch', give: 'de', take: 'le', put: 'rakh', keep: 'rakh', set: 'set kar',
    change: 'badal', update: 'update kar', add: 'add kar', remove: 'hata', delete: 'delete kar',
    install: 'install kar', download: 'download kar', upload: 'upload kar', enable: 'enable kar',
    disable: 'disable kar', access: 'access kar', call: 'call kar', return: 'return kar',
    store: 'store kar', save: 'save kar', load: 'load kar', fetch: 'fetch kar', request: 'request kar',
    respond: 'respond kar', validate: 'validate kar', verify: 'verify kar', authenticate: 'authenticate kar',
    authorize: 'authorize kar', encrypt: 'encrypt kar', decrypt: 'decrypt kar', encode: 'encode kar',
    decode: 'decode kar', generate: 'generate kar', exploit: 'exploit kar', attack: 'attack kar',
    scan: 'scan kar', bypass: 'bypass kar', inject: 'inject kar', trigger: 'trigger kar',
    intercept: 'intercept kar', capture: 'capture kar', handle: 'handle kar', manage: 'manage kar',
    implement: 'implement kar', configure: 'configure kar', deploy: 'deploy kar', execute: 'execute kar',
    define: 'define kar', explain: 'samjha', describe: 'describe kar', discuss: 'discuss kar',
    cover: 'cover kar', include: 'shaamil kar', contain: 'contain kar', provide: 'provide kar',
    allow: 'allow kar', help: 'madad kar', work: 'kaam kar', mean: 'matlab ho', become: 'ban',
    happen: 'ho', occur: 'ho', exist: 'exist kar', depend: 'depend kar', follow: 'follow kar',
    leave: 'chhod', move: 'move kar', want: 'chaah', like: 'pasand kar', love: 'pasand kar',
    hope: 'ummeed kar', believe: 'maan', feel: 'mehsoos kar', live: 'reh', come: 'aa', go: 'ja',
    play: 'khel', watch: 'dekh', listen: 'sun', hear: 'sun', talk: 'baat kar', speak: 'bol',
    wait: 'ruk', remember: 'yaad rakh', forget: 'bhool', compare: 'compare kar', combine: 'combine kar',
    connect: 'connect kar', link: 'link kar', split: 'split kar', join: 'join kar', break: 'tod',
    fix: 'fix kar', solve: 'solve kar', prevent: 'rok', protect: 'protect kar', secure: 'secure kar',
    monitor: 'monitor kar', detect: 'detect kar', log: 'log kar', report: 'report kar',
    submit: 'submit kar', reproduce: 'reproduce kar', discover: 'discover kar', identify: 'identify kar',
    analyze: 'analyze kar', review: 'review kar', practice: 'practice kar', prepare: 'taiyaar kar',
    revise: 'revise kar', apply: 'apply kar', pass: 'pass kar', leak: 'leak ho', expose: 'expose kar',
    steal: 'chura', abuse: 'abuse kar', fail: 'fail ho', succeed: 'safal ho', click: 'click kar',
    press: 'daba', type: 'type kar', enter: 'enter kar', copy: 'copy kar', paste: 'paste kar',
    select: 'select kar', choose: 'chun', pick: 'chun', visit: 'visit kar', redirect: 'redirect kar',
    forward: 'forward kar', parse: 'parse kar', render: 'render kar', process: 'process kar',
    expect: 'expect kar', require: 'require kar', support: 'support kar', hold: 'pakad', need: 'chaah',
    stay: 'ruk', turn: 'badal', cause: 'cause kar', lead: 'le ja', rely: 'rely kar', refer: 'refer kar',
    point: 'point kar', match: 'match kar', print: 'print kar', display: 'display kar', repeat: 'repeat kar',
    consider: 'consider kar', note: 'note kar', ignore: 'ignore kar', miss: 'miss kar', hit: 'hit kar',
    reach: 'pahunch', land: 'land kar', grow: 'bad', cut: 'kaat', pay: 'pay kar', buy: 'khareed',
    sell: 'bech', build: 'bana', train: 'train kar', observe: 'observe kar', notice: 'notice kar',
    avoid: 'avoid kar', limit: 'limit kar', restrict: 'restrict kar', block: 'block kar', grant: 'grant kar',
    assign: 'assign kar', map: 'map kar', mark: 'mark kar', track: 'track kar', trust: 'trust kar', login: 'login kar', logout: 'logout kar', signin: 'sign in kar', signup: 'sign up kar', signout: 'sign out kar', let: 'de', matter: 'matter kar', do: 'kar', issue: 'issue kar', approve: 'approve kar', sign: 'sign kar', rotate: 'rotate kar', exchange: 'exchange kar', refresh: 'refresh kar', revoke: 'revoke kar', expire: 'expire ho', accept: 'accept kar', reject: 'reject kar', deny: 'deny kar', crack: 'crack kar', guess: 'guess kar', fuzz: 'fuzz kar', enumerate: 'enumerate kar', escalate: 'escalate kar', craft: 'craft kar', tamper: 'tamper kar', replay: 'replay kar', forge: 'forge kar', hijack: 'hijack kar', spoof: 'spoof kar', sniff: 'sniff kar', crawl: 'crawl kar', hash: 'hash kar', sanitize: 'sanitize kar', escape: 'escape kar', patch: 'patch kar', mitigate: 'mitigate kar', remediate: 'remediate kar', harden: 'harden kar', audit: 'audit kar', assess: 'assess kar', imagine: 'imagine kar', permit: 'de', enable: 'enable kar', force: 'majboor kar', decide: 'decide kar', continue: 'jaari rakh', plan: 'plan kar', redeem: 'redeem kar', issue: 'issue kar', bring: 'le aa', carry: 'le ja', contact: 'contact kar', notify: 'notify kar', rate: 'rate kar', ship: 'ship kar', publish: 'publish kar', write: 'likh'
  };

  var IRREG = {
    ran: 'run', wrote: 'write', written: 'write', saw: 'see', seen: 'see', gave: 'give', given: 'give',
    took: 'take', taken: 'take', made: 'make', sent: 'send', got: 'get', gotten: 'get', found: 'find',
    built: 'build', kept: 'keep', left: 'leave', told: 'tell', taught: 'teach', thought: 'think',
    knew: 'know', known: 'know', said: 'say', began: 'begin', begun: 'begin', came: 'come', went: 'go',
    gone: 'go', broke: 'break', broken: 'break', chose: 'choose', chosen: 'choose', stole: 'steal',
    stolen: 'steal', forgot: 'forget', forgotten: 'forget', understood: 'understand', held: 'hold',
    paid: 'pay', bought: 'buy', sold: 'sell', grew: 'grow', grown: 'grow', became: 'become',
    heard: 'hear', met: 'meet', lost: 'lose', led: 'lead', fed: 'feed', hit: 'hit', cut: 'cut',
    put: 'put', set: 'set', read: 'read', let: 'let'
  };

  var PAST = { kar: 'kiya', de: 'diya', le: 'liya', ja: 'gaya', ho: 'hua', aa: 'aaya', pi: 'piya', kha: 'khaya' };

  var BE = { be: 1, am: 1, is: 1, are: 1, was: 1, were: 1, been: 1, being: 1 };
  var MODALS = { will: 'fut', would: 'fut', shall: 'fut', can: 'can', could: 'can', may: 'can', might: 'can', should: 'should', must: 'must' };
  var ADVS = { also: 1, always: 1, just: 1, only: 1, still: 1, already: 1, usually: 1, often: 1, typically: 1, simply: 1,
    actually: 1, really: 1, easily: 1, directly: 1, automatically: 1, sometimes: 1, never: 1, even: 1, then: 0, now: 1, again: 1 };
  var COMP_VERBS = { say: 1, know: 1, mean: 1, ensure: 1, show: 1, see: 1, note: 1, find: 1, think: 1, believe: 1,
    remember: 1, realize: 1, understand: 1, notice: 1, learn: 1, hope: 1, tell: 1, confirm: 1, assume: 1, prove: 1 };
  var NOT_VERBY = { is: 1, this: 1, was: 1, has: 1, does: 1, its: 1, his: 1, as: 1, us: 1, yes: 1, thus: 1 };
  var DETS = { the: 1, a: 1, an: 1, this: 1, that: 1, these: 1, those: 1, my: 1, your: 1, his: 1, her: 1, its: 1, our: 1, their: 1, every: 1, each: 1, any: 1, some: 1, no: 1, all: 1 };
  var SUBJ = { i: [1, 'main'], you: [2, 'aap'], he: [3, 'wo'], she: [3, 'wo'], it: [3, 'ye'], we: [4, 'hum'], they: [4, 'wo log'], letus: [4, 'chalo'] };

  var CONTRACTIONS = [
    [/\bcan't\b/gi, 'can not'], [/\bcannot\b/gi, 'can not'], [/\bwon't\b/gi, 'will not'], [/\bdon't\b/gi, 'do not'],
    [/\bdoesn't\b/gi, 'does not'], [/\bdidn't\b/gi, 'did not'], [/\bisn't\b/gi, 'is not'], [/\baren't\b/gi, 'are not'],
    [/\bwasn't\b/gi, 'was not'], [/\bweren't\b/gi, 'were not'], [/\bshouldn't\b/gi, 'should not'],
    [/\bcouldn't\b/gi, 'could not'], [/\bwouldn't\b/gi, 'would not'], [/\bmustn't\b/gi, 'must not'],
    [/\bhaven't\b/gi, 'have not'], [/\bhasn't\b/gi, 'has not'], [/\bhadn't\b/gi, 'had not'],
    [/\bI'm\b/g, 'I am'], [/\b(you|we|they)'re\b/gi, '$1 are'], [/\b(he|she|it|that|there|what|here)'s\b/gi, '$1 is'],
    [/\b(I|you|we|they)'ll\b/gi, '$1 will'], [/\b(I|you|we|they)'ve\b/gi, '$1 have'], [/\b(I|you|we|they)'d\b/gi, '$1 would'],
    [/\blet's\b/gi, 'letus'],
    [/\blog(s|ged|ging)? (in|out)\b/gi, function (m, a, b) { return 'log' + b + ({ s: 's', ged: 'ed', ging: 'ing' }[(a || '').toLowerCase()] || ''); }],
    [/\bsign(s|ed|ing)? (in|up|out)\b/gi, function (m, a, b) { return 'sign' + b + ({ s: 's', ed: 'ed', ing: 'ing' }[(a || '').toLowerCase()] || ''); }],
    [/\blook(s|ed|ing)? at\b/gi, function (m, a) { return 'look' + (a || ''); }]
  ];

  /* ---------------------------------------------------------- helpers */

  var fem = {};
  FEM.forEach(function (w) { fem[w] = 1; });

  function isPlural(word) {
    var w = word.toLowerCase();
    return w.length > 3 && /s$/.test(w) && !/(ss|us|is|ous)$/.test(w) && !NOT_VERBY[w];
  }

  function singular(w) {
    return w.replace(/ies$/, 'y').replace(/(ches|shes|sses|xes)$/, function (m) { return m.slice(0, -2); }).replace(/s$/, '');
  }

  function isFem(word) { return !!fem[singular(word.toLowerCase())] || !!fem[word.toLowerCase()]; }

  function parseSpec(spec) {
    var parts = spec.split(' ');
    var stem = parts.pop();
    return { pre: parts.join(' '), stem: stem };
  }

  function parseVerb(lc) {
    if (VERBS[lc]) { return { base: lc, form: 'base' }; }
    if (IRREG[lc] && VERBS[IRREG[lc]]) { return { base: IRREG[lc], form: 'ed' }; }
    var m;
    if ((m = lc.match(/^(.+)ing$/))) {
      var c = [m[1], m[1] + 'e', m[1].replace(/(.)\1$/, '$1')];
      for (var i = 0; i < c.length; i++) { if (VERBS[c[i]]) { return { base: c[i], form: 'ing' }; } }
    }
    if ((m = lc.match(/^(.+)ed$/))) {
      var d = [m[1], m[1] + 'e', m[1].replace(/(.)\1$/, '$1'), m[1].replace(/i$/, 'y')];
      for (var j = 0; j < d.length; j++) { if (VERBS[d[j]]) { return { base: d[j], form: 'ed' }; } }
    }
    if ((m = lc.match(/^(.+?)(?:es|s)$/)) && !/ss$/.test(lc)) {
      var e = [lc.slice(0, -1), /es$/.test(lc) ? lc.slice(0, -2) : '', lc.replace(/ies$/, 'y')];
      for (var k = 0; k < e.length; k++) { if (VERBS[e[k]]) { return { base: e[k], form: 's' }; } }
    }
    return null;
  }

  var vowelEnd = function (s) { return /[aeiou]$/.test(s); };

  function inf(v, oblique) {
    var s = v.stem, w;
    if (s === 'ja') { w = 'jaana'; } else if (s === 'aa') { w = 'aana'; } else { w = s + 'na'; }
    if (oblique) { w = w.replace(/na$/, 'ne'); }
    return (v.pre ? v.pre + ' ' : '') + w;
  }

  function habit(v, pn) {
    var s = v.stem, h = s === 'ja' ? 'jaata' : s === 'aa' ? 'aata' : s + 'ta';
    if (pn === 2 || pn === 4) { h = h.replace(/ta$/, 'te'); }
    return (v.pre ? v.pre + ' ' : '') + h;
  }

  function past(v, pn) {
    var s = v.stem, p = PAST[s] || (vowelEnd(s) ? s + 'ya' : s + 'a');
    if (pn === 4 || pn === 2) { p = p.replace(/a$/, 'e'); }
    return (v.pre ? v.pre + ' ' : '') + p;
  }

  function future(v, pn) {
    var s = v.stem, w;
    if (s === 'ja' || s === 'aa' || s === 'kha') {
      var b = s === 'ja' ? 'jaa' : s === 'aa' ? 'aa' : 'kha';
      w = b + ({ 1: 'oonga', 2: 'oge', 3: 'yega', 4: 'yenge' })[pn];
    } else if (/[eio]$/.test(s)) {
      var base = s.slice(0, -1);
      w = ({ 1: base + 'oonga', 2: base + 'oge', 3: s + 'ga', 4: s + 'nge' })[pn];
    } else {
      w = s + ({ 1: 'oonga', 2: 'oge', 3: 'ega', 4: 'enge' })[pn];
    }
    return (v.pre ? v.pre + ' ' : '') + w;
  }

  function imperative(v) {
    var s = v.stem, w;
    if (s === 'ja') { w = 'jao'; } else if (s === 'aa') { w = 'aao'; } else if (/e$/.test(s)) { w = s.slice(0, -1) + 'o'; } else if (/o$/.test(s)) { w = s; } else { w = s + 'o'; }
    return (v.pre ? v.pre + ' ' : '') + w;
  }

  function polite(v) {
    var s = v.stem, w;
    if (s === 'ja') { w = 'jaayein'; } else if (s === 'aa') { w = 'aayein'; } else if (s === 'ho') { w = 'hon'; } else if (/[eo]$/.test(s)) { w = s + 'in'; } else { w = s + 'ein'; }
    return (v.pre ? v.pre + ' ' : '') + w;
  }

  function stemOnly(v) { return (v.pre ? v.pre + ' ' : '') + v.stem; }

  var HAI = {
    pres: { 1: 'hoon', 2: 'ho', 3: 'hai', 4: 'hain' },
    past: { 1: 'tha', 2: 'the', 3: 'tha', 4: 'the' },
    fut: { 1: 'hoonga', 2: 'hoge', 3: 'hoga', 4: 'honge' }
  };

  var SAKTA = { 1: 'sakta', 2: 'sakte', 3: 'sakta', 4: 'sakte' };
  var RAHA = { 1: 'raha', 2: 'rahe', 3: 'raha', 4: 'rahe' };

  /* ------------------------------------------------------------ tokens */

  function makeToken(chunk) {
    var pre = '', post = '', body = chunk;
    var m = body.match(/^[("'“‘\[]+/);
    if (m) { pre = m[0]; body = body.slice(pre.length); }
    m = body.match(/[)"'”’\].,;:!?]+$/);
    if (m && !/^[.]+$/.test(body)) {
      var cut = m[0];
      if (/^['’]s?$/.test(cut)) { cut = ''; }
      post = cut;
      body = body.slice(0, body.length - cut.length);
    }
    return { orig: body, lc: body.toLowerCase(), pre: pre, post: post, hi: null };
  }

  var titleMode = false;

  function isProtected(t, idx) {
    var w = t.orig;
    if (!w) { return true; }
    if (/[0-9_\/@#%+=<>{}\\|~^*]/.test(w)) { return true; }
    if (/^https?:/i.test(w)) { return true; }
    if (/[A-Za-z]\.[A-Za-z]/.test(w)) { return true; }
    if (/^[A-Z]{2,}s?$/.test(w)) { return true; }
    if (/[a-z][A-Z]/.test(w)) { return true; }
    if (/^[^A-Za-z]+$/.test(w)) { return true; }
    if (!titleMode && idx > 0 && /^[A-Z][a-z]/.test(w) && !WORDS.hasOwnProperty(t.lc) && !CONJ[t.lc] && !PREP[t.lc] && !SUBJ[t.lc] && !isAux(t.lc)) { return true; }
    if (/[A-Za-z]-[A-Za-z]/.test(w) && !/^(real|well|up|so|step|one|two|non|pre|re)-/i.test(w)) { return false; }
    return false;
  }

  /* --------------------------------------------------- clause handling */

  function isAux(lc) { return BE[lc] || MODALS[lc] !== undefined || lc === 'do' || lc === 'does' || lc === 'did' || lc === 'have' || lc === 'has' || lc === 'had' || lc === 'not'; }

  function verbCandidate(tokens, i, afterAux) {
    var t = tokens[i];
    if (t.protect || t.hi !== null) { return null; }
    var pv = parseVerb(t.lc);
    if (!pv || NOT_VERBY[t.lc]) { return null; }
    var prev = i > 0 ? tokens[i - 1] : null;
    if (afterAux) { return pv; }
    if (!prev) { return pv.form === 'ing' ? null : pv; }
    if (SUBJ[prev.lc] || isAux(prev.lc) || ADVS[prev.lc] !== undefined) { return pv.form === 'ing' && !BE[prev.lc] ? null : pv; }
    if (pv.form === 'ing') { return null; }
    if (DETS[prev.lc] || PREP[prev.lc]) { return null; }
    if (pv.form === 's' || pv.form === 'ed') { return pv; }
    if (pv.form === 'base' && isPlural(prev.lc)) { return pv; }
    if (pv.form === 'base' && prev && !DETS[prev.lc] && i > 0 && !pv.ambiguous) { return null; }
    return null;
  }

  function findGroup(tokens) {
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t.protect || t.hi !== null) { continue; }
      var lc = t.lc;
      if (SUBJ[lc]) { continue; }
      if (BE[lc] || MODALS[lc] !== undefined) { return i; }
      if (lc === 'do' || lc === 'does' || lc === 'did') {
        var nx = tokens[i + 1];
        if (nx && (nx.lc === 'not' || (parseVerb(nx.lc) && !nx.protect))) { return i; }
      }
      if (lc === 'have' || lc === 'has' || lc === 'had') { return i; }
      if (verbCandidate(tokens, i, false)) { return i; }
    }
    return -1;
  }

  function parseGroup(tokens, start) {
    var g = { neg: false, advs: [], tense: 'pres', perfect: false, prog: false, passive: false, modal: null,
      main: null, be: null, have: false, poss: false, special: null, inf: null, end: start };
    var i = start;
    var sawAux = false;

    while (i < tokens.length) {
      var t = tokens[i];
      var lc = t.lc;
      if (t.protect || t.hi !== null) { break; }

      if (lc === 'not') { g.neg = true; }
      else if (lc === 'never') { g.neg = true; g.advs.push('kabhi'); }
      else if (ADVS[lc]) { g.advs.push(WORDS[lc] || lc); }
      else if (MODALS[lc] !== undefined) {
        sawAux = true;
        var m = MODALS[lc];
        if (m === 'fut') { g.tense = 'fut'; } else { g.modal = m; }
      }
      else if (lc === 'do' || lc === 'does' || lc === 'did') {
        var n1 = tokens[i + 1];
        if (n1 && (n1.lc === 'not' || (parseVerb(n1.lc) && !n1.protect))) { sawAux = true; if (lc === 'did') { g.tense = 'past'; } }
        else { g.main = { v: parseSpec(VERBS.make.replace('bana', 'kar')), form: lc === 'did' ? 'ed' : 'base' }; g.end = i + 1; return g; }
      }
      else if (lc === 'have' || lc === 'has' || lc === 'had') {
        sawAux = true;
        var nx = tokens[i + 1];
        if (nx && nx.lc === 'to') { g.modal = 'have'; i++; if (lc === 'had') { g.tense = 'past'; } }
        else if (nx && parseVerb(nx.lc) && (parseVerb(nx.lc).form === 'ed' || IRREG[nx.lc]) && !nx.protect) { g.perfect = true; if (lc === 'had') { g.tense = 'past'; } }
        else if (nx && (nx.lc === 'been')) { g.perfect = true; if (lc === 'had') { g.tense = 'past'; } }
        else { g.poss = true; if (lc === 'had') { g.tense = 'past'; } g.end = i + 1; return g; }
      }
      else if (BE[lc]) {
        sawAux = true;
        g.be = lc;
        if (lc === 'was' || lc === 'were') { g.tense = 'past'; }
        var nb = tokens[i + 1];
        var pn = nb && !nb.protect ? parseVerb(nb.lc) : null;
        if (pn && pn.form === 'ing') { g.prog = true; }
        else if (pn && (pn.form === 'ed')) { g.passive = true; }
        else if (lc === 'been' && nb && nb.lc === 'being') { /* skip */ }
      }
      else {
        var pv = verbCandidate(tokens, i, sawAux);
        if (!pv) { break; }
        if (g.be && !g.prog && !g.passive && !g.perfect && pv.form === 'ed') { g.passive = true; }
        var nx2 = tokens[i + 1];
        var nx3 = tokens[i + 2];
        if (/^(want|need|try|start|begin|forget|remember|learn|decide|continue|plan)$/.test(pv.base) && nx2 && nx2.lc === 'to' && nx3 && parseVerb(nx3.lc) && !nx3.protect) {
          g.special = pv.base === 'begin' ? 'start' : pv.base;
          g.inf = parseSpec(VERBS[parseVerb(nx3.lc).base]);
          g.tense = pv.form === 'ed' ? 'past' : g.tense;
          g.end = i + 3;
          return g;
        }
        if (pv.base === 'need' && !(nx2 && nx2.lc === 'to')) { g.special = 'needobj'; g.end = i + 1; return g; }
        if (pv.form === 'ed' && !g.passive && !g.perfect && !g.be) { g.tense = 'past'; }
        g.main = { v: parseSpec(VERBS[pv.base]), form: pv.form, base: pv.base };
        g.end = i + 1;
        return g;
      }
      i++;
      g.end = i;
    }
    return g;
  }

  function subjectNumber(subjTokens, g) {
    for (var i = subjTokens.length - 1; i >= 0; i--) {
      var s = SUBJ[subjTokens[i].lc];
      if (s) { return s[0]; }
    }
    var last = null;
    for (var j = subjTokens.length - 1; j >= 0; j--) { if (subjTokens[j].orig) { last = subjTokens[j]; break; } }
    var pn = 3;
    if (last && isPlural(last.orig) && !last.protect) { pn = 4; }
    if (g.be === 'am') { pn = 1; }
    if ((g.be === 'are' || g.be === 'were') && pn === 3) { pn = 4; }
    return pn;
  }

  function realize(g, pn, imper) {
    var hai = function (tense) { return HAI[tense || g.tense][pn]; };
    var neg = g.neg ? 'nahi ' : '';
    var v = g.main ? g.main.v : null;
    var pre = v && v.pre ? v.pre + ' ' : '';
    var bare = v ? { pre: '', stem: v.stem } : null;
    var kar = { pre: '', stem: 'kar' };

    if (g.special === 'want') {
      return neg + inf(g.inf) + ' ' + (pn === 2 || pn === 4 ? 'chahte' : 'chahta') + ' ' + hai();
    }
    if (g.special === 'need') {
      return neg + inf(g.inf) + ' ' + (g.tense === 'past' ? 'pada' : g.tense === 'fut' ? 'padega' : 'padta ' + hai('pres'));
    }
    if (g.special === 'try') {
      return neg + inf(g.inf, true) + ' ki koshish ' + habit(kar, pn) + ' ' + hai('pres');
    }
    if (g.special === 'start') {
      return neg + inf(g.inf) + ' shuru ' + habit(kar, pn) + ' ' + hai('pres');
    }
    if (g.special === 'forget') {
      return g.neg ? inf(g.inf) + ' mat bhoolo' : inf(g.inf) + ' bhool ' + (pn === 4 || pn === 2 ? 'jaate ' : 'jaata ') + hai('pres');
    }
    if (g.special === 'remember') { return neg + inf(g.inf) + ' yaad ' + (imper ? 'rakho' : 'rakhta ' + hai('pres')); }
    if (g.special === 'learn') { return neg + inf(g.inf) + ' seekhta ' + hai('pres'); }
    if (g.special === 'decide') { return neg + inf(g.inf, true) + ' ka faisla ' + habit(kar, pn) + ' ' + hai('pres'); }
    if (g.special === 'continue') { return neg + inf(g.inf) + ' jaari ' + habit({ pre: '', stem: 'rakh' }, pn) + ' ' + hai('pres'); }
    if (g.special === 'plan') { return neg + inf(g.inf, true) + ' ka plan ' + habit({ pre: '', stem: 'bana' }, pn) + ' ' + hai('pres'); }
    if (g.special === 'needobj') { return neg + 'chahiye'; }
    if (g.poss) {
      if (g.modal === 'should' || g.modal === 'must') { return neg + (pn === 4 ? 'hone' : 'hona') + ' chahiye'; }
      if (g.modal === 'can') { return neg + 'ho ' + SAKTA[pn] + ' ' + HAI.pres[pn]; }
      return neg + hai();
    }

    if (!v) {
      if (g.modal === 'can') { return neg + 'ho ' + SAKTA[pn] + ' ' + hai('pres'); }
      if (g.modal === 'should') { return neg + 'hona chahiye'; }
      if (g.modal === 'must' || g.modal === 'have') { return neg + 'hona padega'; }
      return neg + hai();
    }

    if (g.modal === 'can') {
      if (g.passive) { return pre + neg + past(bare, 3) + ' ja ' + SAKTA[pn] + ' ' + HAI.pres[pn]; }
      return pre + neg + v.stem + ' ' + SAKTA[pn] + ' ' + HAI.pres[pn];
    }
    if (g.modal === 'should') {
      return g.passive ? pre + neg + past(bare, 3) + ' jaana chahiye' : neg + inf(v) + ' chahiye';
    }
    if (g.modal === 'must') { return g.neg ? 'kabhi nahi ' + inf(v) + ' chahiye' : inf(v) + ' padega'; }
    if (g.modal === 'have') { return neg + inf(v) + ' ' + (g.tense === 'past' ? 'pada' : g.tense === 'fut' ? 'padega' : 'padta ' + HAI.pres[pn]); }

    if (g.passive) {
      var jaa = g.tense === 'past' ? (pn === 4 ? 'gaye' : 'gaya') : g.tense === 'fut' ? (pn === 4 ? 'jaayenge' : 'jaayega') : (pn === 4 ? 'jaate ' + HAI.pres[pn] : 'jaata ' + HAI.pres[pn]);
      return pre + neg + past(bare, pn === 4 ? 4 : 3) + ' ' + jaa;
    }
    if (g.prog) { return pre + neg + v.stem + ' ' + RAHA[pn] + ' ' + hai(); }
    if (g.perfect) {
      if (g.neg) { return pre + neg + past(bare, 3) + ' ' + hai(); }
      return pre + bare.stem + ' ' + (pn === 2 || pn === 4 ? 'chuke' : 'chuka') + ' ' + hai();
    }
    if (imper) { return g.neg ? pre + 'mat ' + v.stem + 'o' : imperative(v); }

    if (g.tense === 'fut') { return pre + neg + future(bare, pn); }
    if (g.tense === 'past') { return pre + neg + past(bare, 3); }
    return pre + neg + habit(bare, pn) + ' ' + hai('pres');
  }

  /* ------------------------------------------------------ segment pass */

  var ADJ_INF = { important: 1, easy: 1, hard: 1, difficult: 1, possible: 1, necessary: 1, good: 1, better: 1, best: 1,
    useful: 1, crucial: 1, essential: 1, simple: 1, helpful: 1, able: 1, enough: 1, ready: 1 };
  var SKIP_DET = { the: 1, a: 1, an: 1 };

  function nounish(t) {
    if (t.protect) { return true; }
    if (t.hi !== null) { return false; }
    var lc = t.lc;
    if (PREP[lc] || CONJ[lc] || SUBJ[lc] || isAux(lc) || lc === 'to' || lc === 'objit') { return false; }
    if (ADVS[lc] !== undefined && lc !== 'only' && lc !== 'even') { return false; }
    return true;
  }

  function word(t, isObj) {
    if (t.hi !== null) { return t.hi; }
    if (t.protect) { return t.orig; }
    var lc = t.lc;
    if (isObj && (lc === 'it')) { return 'ise'; }
    if (isObj && (lc === 'them')) { return 'unhein'; }
    if (lc === 'letus') { return 'chalo'; }
    if (WORDS.hasOwnProperty(lc)) { return WORDS[lc]; }
    if (CONJ[lc]) { return CONJ[lc]; }
    return t.orig;
  }

  function postfor(prep, head) {
    if (prep === 'of') {
      if (!head) { return 'ka'; }
      if (isFem(head)) { return 'ki'; }
      if (isPlural(head)) { return 'ke'; }
      return 'ka';
    }
    return PREP[prep];
  }

  /* noun phrase starting at index j: nouns (of NP) (and NP) */
  function takeNP(tokens, j, isObj, depth) {
    var words = [];
    var head = '';
    var k = j;
    var count = 0;
    while (k < tokens.length && SKIP_DET[tokens[k].lc] && tokens[k].hi === null && !tokens[k].protect) { k++; }
    while (k < tokens.length && count < 4 && nounish(tokens[k]) && !(count > 0 && tokens[k].pre)) {
      var w = word(tokens[k], isObj && count === 0);
      if (!tokens[k].protect && /'s$/i.test(tokens[k].orig) && tokens[k + 1]) {
        w = tokens[k].orig.slice(0, -2) + ' ' + postfor('of', tokens[k + 1].orig);
      }
      if (w) { words.push(w); }
      head = tokens[k].orig;
      k++;
      count++;
      if (tokens[k - 1].post) { break; }
    }
    if (!count) { return { text: '', head: '', end: j, n: 0 }; }
    var text = words.join(' ');

    var nx = tokens[k];
    if (depth < 3 && nx && nx.hi === null && !nx.protect && !tokens[k - 1].post) {
      if (nx.lc === 'of') {
        var sub = takeNP(tokens, k + 1, isObj, depth + 1);
        if (sub.n) {
          text = (sub.text ? sub.text + ' ' : '') + postfor('of', head) + ' ' + text;
          head = sub.head && false ? sub.head : head;
          k = sub.end;
        }
      } else if (nx.lc === 'and' || nx.lc === 'or') {
        var sub2 = takeNP(tokens, k + 1, isObj, depth + 1);
        if (sub2.n) {
          text = text + ' ' + (nx.lc === 'and' ? 'aur' : 'ya') + ' ' + sub2.text;
          head = sub2.head;
          k = sub2.end;
        }
      }
    }
    return { text: text, head: head, end: k, n: count };
  }

  /* Convert tokens (no finite verb) into Hindi order. */
  function phrasePass(tokens, isRest, prevHint) {
    var out = [];
    var pps = [];
    var i = 0;

    var push = function (text, tok, flags) {
      var it = { text: text, raw: tok ? tok.orig : '', post: tok ? tok.post : '', pre: tok ? tok.pre : '' };
      if (flags) { Object.keys(flags).forEach(function (f) { it[f] = flags[f]; }); }
      out.push(it);
      return it;
    };

    while (i < tokens.length) {
      var t = tokens[i];
      var lc = t.lc;

      /* to + verb : purpose or infinitive */
      if (t.hi === null && !t.protect && lc === 'to') {
        var k = i + 1;
        while (k < tokens.length && SKIP_DET[tokens[k].lc]) { k++; }
        var pvv = tokens[k] && !tokens[k].protect && tokens[k].hi === null ? parseVerb(tokens[k].lc) : null;
        if (pvv && pvv.form === 'base' && VERBS[pvv.base]) {
          var obj = takeNP(tokens, k + 1, true, 0);
          var vs = parseSpec(VERBS[pvv.base]);
          var prevOut = out[out.length - 1];
          var how = prevOut && /^kaise$/.test(prevOut.text);
          var adjPrev = prevOut && ADJ_INF[prevOut.raw ? prevOut.raw.toLowerCase() : ''];
          var lastTok = obj.n ? tokens[obj.end - 1] : tokens[k];
          var body = (obj.text ? obj.text + ' ' : '');
          if (how) {
            out.pop();
            push(body + 'kaise ' + polite(vs), lastTok);
          } else if (adjPrev) {
            var adjItem = out.pop();
            push(body + inf(vs), lastTok);
            out.push(adjItem);
          } else {
            var item = push(body + inf(vs, true) + ' ke liye', lastTok, { pp: true });
            if (isRest) { pps.push(out.pop()); }
          }
          i = obj.n ? obj.end : k + 1;
          continue;
        }
      }

      if (t.hi === null && !t.protect && PREP[lc] !== undefined) {
        var np = takeNP(tokens, i + 1, true, 0);
        var lastT = np.n ? tokens[np.end - 1] : t;
        var pi = push((np.text ? np.text + ' ' : '') + postfor(lc, np.head), lastT, { pp: true });
        pi.pre = t.pre;
        if (isRest && lc !== 'of') { pps.push(out.pop()); }
        i = np.n ? np.end : i + 1;
        continue;
      }

      if (nounish(t) && !t.protect && WORDS[lc] !== '' ) {
        var nn = takeNP(tokens, i, isRest, 0);
        if (nn.n) {
          var lt = tokens[nn.end - 1];
          var np1 = push(nn.text, lt);
          np1.pre = t.pre;
          i = nn.end;
          continue;
        }
      }

      if (t.protect && nounish(t)) {
        var np2 = takeNP(tokens, i, isRest, 0);
        if (np2.n) {
          var lt2 = tokens[np2.end - 1];
          var itm = push(np2.text, lt2);
          itm.pre = t.pre;
          i = np2.end;
          continue;
        }
      }

      var w = word(t, isRest);
      push(w, t);
      i++;
    }
    return pps.concat(out);
  }

  function render(items) {
    var parts = [];
    items.forEach(function (it) {
      if (it.text === '' && !it.post) { return; }
      parts.push((it.pre || '') + it.text + (it.post || ''));
    });
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* --------------------------------------------------- clause converter */

  var WH_START = /^(how|why|what|where|when|whether|who|which)$/;

  function convertClause(tokens) {
    if (!tokens.length) { return ''; }
    var vi = findGroup(tokens);

    if (vi === -1) {
      return render(phrasePass(tokens, false));
    }

    var g = parseGroup(tokens, vi);
    var subj = tokens.slice(0, vi);
    var rest = tokens.slice(g.end);
    var imper = false;

    var whSubject = subj.length === 1 && /^(what|who|why|how|where|when)$/.test(subj[0].lc) && g.be && !g.main && !g.prog && !g.passive;

    var lead = [];
    while (subj.length && !subj[0].protect && subj[0].hi === null && (ADVS[subj[0].lc] || subj[0].lc === 'please' || subj[0].lc === 'first' || subj[0].lc === 'now')) {
      var a0 = subj.shift();
      if (a0.lc === 'never') { g.neg = true; g.advs.push('kabhi'); } else { lead.push(WORDS[a0.lc] || a0.lc); }
    }
    g.advs = lead.concat(g.advs);

    var pn = subjectNumber(subj, g);
    var hasSubj = subj.some(function (t) { return t.orig; });
    if (!hasSubj && g.main && g.main.form === 'base' && !g.be && !g.modal && g.tense === 'pres' && !g.perfect && !g.prog) { imper = true; }
    if (!hasSubj && g.be && !g.main) { pn = (g.be === 'are' || g.be === 'were') ? 4 : pn; }

    var subjText = render(phrasePass(subj, false));
    var restText;
    if (rest.length && !rest[0].protect && SUBJ[rest[0].lc] && findGroup(rest) > 0 && g.main && !g.be) {
      var vtc = realize(g, pn, imper);
      return [subjText, advText, vtc, 'ki', convertClause(rest)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    }
    if (rest.length && !rest[0].protect && WH_START.test(rest[0].lc) && findGroup(rest.slice(1)) !== -1) {
      restText = convertClause(rest);
    } else {
      restText = render(phrasePass(rest, true));
    }
    var advText = g.advs.join(' ');

    /* "allow X to Y", "help X to Y": X ko Y karne ... */
    var OBJINF = { allow: ['de', 'karne', ''], permit: ['de', 'karne', ''], let: ['de', 'karne', ''], help: ['madad kar', 'karne', 'mein'],
      enable: ['qaabil bana', 'karne', 'ke'], force: ['majboor kar', 'karne', 'ke liye'] };
    if (g.main && OBJINF[g.main.base] && rest.length) {
      var ti = -1;
      for (var r = 1; r < rest.length - 1; r++) {
        if (rest[r].lc === 'to' && !rest[r].protect && parseVerb(rest[r + 1].lc)) { ti = r; break; }
      }
      if (ti > 0) {
        var v2 = parseVerb(rest[ti + 1].lc);
        var oi = OBJINF[g.main.base];
        g.main.v = parseSpec(oi[0]);
        var npText = render(phrasePass(rest.slice(0, ti), false)) + ' ko';
        var objText = render(phrasePass(rest.slice(ti + 2), true));
        var infText = inf(parseSpec(VERBS[v2.base]), true) + (oi[2] ? ' ' + oi[2] : '');
        var vt = realize(g, pn, imper);
        return [subjText, advText, npText, objText, infText, vt].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      }
    }

    var verbText = realize(g, pn, imper);

    if (g.special === 'needobj') {
      return [subjText ? subjText + ' ko' : '', restText, 'chahiye'].filter(Boolean).join(' ');
    }
    if (g.poss && subjText) { subjText += ' ke paas'; }

    var pieces = whSubject ? [restText, subjText, advText, verbText] : [subjText, advText, restText, verbText];
    return pieces.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }

  /* ------------------------------------------------ sentence converter */

  function prepareTokens(chunks) {
    var tokens = chunks.map(makeToken);

    var out = [];
    var i = 0;
    while (i < tokens.length) {
      var matched = false;
      for (var n = 5; n >= 2 && !matched; n--) {
        if (i + n > tokens.length) { continue; }
        var slice = tokens.slice(i, i + n);
        if (slice.slice(0, -1).some(function (t) { return t.post; })) { continue; }
        var key = slice.map(function (t) { return t.lc; }).join(' ');
        if (PHRASES[key] !== undefined) {
          var last = slice[slice.length - 1];
          var hiv = PHRASES[key];
          if (hiv === '\u0001be') {
            var be = key.split(' ')[1];
            out.push({ orig: '', lc: '', pre: '', post: '', hi: '', empty: true, protect: false });
            out.push({ orig: be, lc: (be === 'are' || be === 'were') ? be : be, pre: '', post: last.post, hi: null, protect: false });
          } else {
            out.push({ orig: key, lc: key, pre: slice[0].pre, post: last.post, hi: hiv, protect: false });
          }
          i += n;
          matched = true;
        } else if (PREP[key] !== undefined) {
          out.push({ orig: key, lc: key, pre: slice[0].pre, post: last0(slice).post, hi: null, protect: false });
          i += n;
          matched = true;
        }
      }
      if (!matched) { out.push(tokens[i]); i++; }
    }

    out.forEach(function (t, idx) {
      if (t.protect === undefined) { t.protect = isProtected(t, idx); }
      var m = t.post.match(/[,;:.!?]+/);
      t.endp = m ? m[0] : '';
      t.post = t.post.replace(/[,;:.!?]+/g, '');
    });
    return out;
  }

  function last0(a) { return a[a.length - 1]; }

  var SOFT_CONJ = { and: 1, or: 1, but: 1, so: 1 };

  function hasVerbAfter(tokens, from) {
    var seg = [];
    for (var i = from; i < tokens.length; i++) {
      var t = tokens[i];
      if (!t.protect && t.hi === null && CONJ[t.lc] !== undefined && !SOFT_CONJ[t.lc] === false && seg.length) { break; }
      seg.push(t);
      if (t.endp && /[,;:]/.test(t.endp)) { break; }
    }
    return findGroup(seg) !== -1;
  }

  function convertSentence(chunks) {
    var tokens = prepareTokens(chunks);

    for (var q = 0; q < tokens.length - 2; q++) {
      if (tokens[q].lc === 'in' && tokens[q + 1].lc === 'order' && tokens[q + 2].lc === 'to') { tokens.splice(q, 2); }
    }

    var clauses = [];
    var seps = [];
    var cur = [];

    var flush = function (sep) { clauses.push(cur); seps.push(sep || null); cur = []; };

    tokens.forEach(function (t, idx) {
      var lc = t.lc;
      var free = !t.protect && t.hi === null;
      var next = tokens[idx + 1];
      var isConj = free && CONJ[lc] !== undefined;

      if (isConj && SOFT_CONJ[lc] && !hasVerbAfter(tokens, idx + 1)) { isConj = false; }
      if (isConj && (lc === 'so') && next && /^(that|far)$/.test(next.lc)) { isConj = false; }
      if (isConj && (lc === 'which' || lc === 'who') && idx === 0) { isConj = false; }
      if (isConj && lc === 'then' && idx === 0) { isConj = false; }
      if (isConj && lc === 'once' && !(next && (SUBJ[next.lc] || SKIP_DET[next.lc]))) { isConj = false; }

      var timeConj = free && /^(after|before|until)$/.test(lc) && next && (SUBJ[next.lc] || SKIP_DET[next.lc] || DETS[next.lc]) && hasVerbAfter(tokens, idx + 1) &&
        (function () { var seg = tokens.slice(idx + 1, idx + 6); var vi = findGroup(seg); return vi > 0; })();

      var thatComp = free && lc === 'that' && idx > 0 && tokens[idx - 1].hi === null && (function () {
        var pv = parseVerb(tokens[idx - 1].lc);
        return pv && COMP_VERBS[pv.base];
      })();

      var relThat = free && lc === 'that' && idx > 0 && !thatComp && next && next.hi === null && !next.protect &&
        (BE[next.lc] || MODALS[next.lc] !== undefined || (parseVerb(next.lc) && !SKIP_DET[next.lc] && parseVerb(next.lc).form !== 'base'));

      if (thatComp) { cur.length ? flush({ text: 'ki' }) : null; return; }
      if (relThat) { if (cur.length) { flush({ text: 'jo' }); } return; }
      if (timeConj) {
        var map = { after: 'uske baad jab', before: 'usse pehle jab', until: 'jab tak' };
        if (cur.length) { flush({ text: map[lc] }); } else { clauses.push([]); seps.push({ text: map[lc] }); }
        return;
      }
      if (isConj) {
        if (cur.length) { flush({ text: CONJ[lc] }); } else { clauses.push([]); seps.push({ text: CONJ[lc] }); }
        return;
      }
      cur.push(t);
      if (t.endp && /[,;:]/.test(t.endp)) { flush(null); }
    });
    if (cur.length) { clauses.push(cur); seps.push(null); }

    var result = [];
    for (var c = 0; c < clauses.length; c++) {
      var cl = clauses[c];
      var txt = convertClause(cl);
      var endp = cl.length ? cl[cl.length - 1].endp : '';
      if (txt) { result.push(txt + endp); } else if (endp && result.length) { result[result.length - 1] += endp; }
      if (seps[c]) { result.push(seps[c].text); }
    }
    return { text: result.join(' ').replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim() };
  }

  function splitSentences(chunks) {
    var sentences = [];
    var cur = [];
    var ABBR = /^(e\.g|i\.e|etc|vs|approx|dr|mr|mrs|no|fig|eg|ie)\.?$/i;
    for (var i = 0; i < chunks.length; i++) {
      cur.push(chunks[i]);
      var body = chunks[i].replace(/[)"'”’\]]+$/, '');
      if (/[.!?]$/.test(body) && !ABBR.test(body.replace(/[.!?]+$/, '') + '.') ) {
        var nx = chunks[i + 1];
        if (!nx || /^[A-Z"'(“\[]/.test(nx)) { sentences.push(cur); cur = []; }
      }
    }
    if (cur.length) { sentences.push(cur); }
    return sentences;
  }

  function preNormalize(text) {
    CONTRACTIONS.forEach(function (c) {
      text = text.replace(c[0], function () {
        var args = arguments;
        var m = args[0];
        var rep = typeof c[1] === 'function' ? c[1].apply(null, args) : m.replace(new RegExp(c[0].source, 'i'), c[1]);
        if (/^[A-Z]/.test(m) && rep) { rep = rep.charAt(0).toUpperCase() + rep.slice(1); }
        return rep;
      });
    });
    return text.replace(/[\u2014\u2013]/g, '-').replace(/\u2019/g, "'");
  }

  function convert(text) {
    if (!text || !/[A-Za-z]/.test(text)) { return text; }
    var lead = text.match(/^\s*/)[0];
    var trail = text.match(/\s*$/)[0];
    var core = preNormalize(text.trim());
    var chunks = core.split(/\s+/).filter(Boolean);
    var sentences = splitSentences(chunks);

    var out = sentences.map(function (s) {
      var alpha = s.filter(function (c) { return /^[("'\u201c]*[A-Za-z]{4,}/.test(c); });
      var caps = alpha.filter(function (c) { return /^[("'\u201c]*[A-Z]/.test(c); });
      titleMode = alpha.length >= 3 && caps.length >= 3 && caps.length / alpha.length >= 0.6 && !/[.!?]$/.test(s[s.length - 1].replace(/["')\u201d]+$/, ''));
      var res = convertSentence(s);
      var txt = res.text;
      var first = s[0].replace(/^[("'“‘\[]+/, '').charAt(0);
      if (first && /[A-Z]/.test(first) && txt) {
        var m = txt.match(/[A-Za-z]/);
        if (m) { var k = txt.indexOf(m[0]); txt = txt.slice(0, k) + m[0].toUpperCase() + txt.slice(k + 1); }
      }
      return txt;
    });

    return lead + out.join(' ') + trail;
  }

  return { convert: convert };
});
