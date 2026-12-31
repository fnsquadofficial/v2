/* Checks for usernames, on top of the letters and length in board.js. They run before a name is saved,
   and again before anyone else's name is shown, so a rude one added some other way stays hidden.
   The words are scrambled (ROT13) so they can't be read here by accident. A leading * means the word only counts
   when it stands alone, because it also sits inside real names and places. */
const nameWhy=(()=>{const R=s=>s.replace(/[a-z]/g,c=>String.fromCharCode((c.charCodeAt(0)-84)%26+97));
  const ALL=R('shpx avttre avttn snttbg ovgpu juber cravf intvan cbea uvgyre encvfg crqbcuvy cnrqbcuvy chxvznx ynapnh ynawvnb pvonv purronv xbagby atragbg onwvatna crynphe unenzwnqnu ergneq genaal nffubyr onfgneq ohahuqvev xvyylbhefrys jnaxre zbgureshpx *fuvg *ohyyfuvg *phag *anmv *xvznx *chxv *zrzrx *cnagng *ohgbu *xbarx *xbgr *fhaqny *wnynat *onov *nawvat *xryvat *cnevnu *cnevn *xxx *xlf *frk *frxf *qvpx *pbpx *chffl *fyhg *puvax *fcvp *cnxv *nany *phz *encr *gjng *snt *avt *ubzb').split(' ');
  const PART=ALL.filter(w=>w[0]!=='*'),WORD=new Set(ALL.filter(w=>w[0]==='*').map(w=>w.slice(1)));
  const STAFF=new Set(['admin','administrator','moderator','official','rasmi','staff','polis','police','fia','mcmc']);
  const leet={0:'o',1:'i',3:'e',4:'a',5:'s',7:'t',8:'b'};
  return n=>{const low=n.toLowerCase(),un=low.replace(/[0134578]/g,c=>leet[c]),joined=[low,un].map(s=>s.replace(/[^a-z]/g,'')),
      forms=[...joined,...joined.map(s=>s.replace(/(.)\1+/g,'$1'))],words=[...low.split(/[^a-z]+/),...un.split(/[^a-z]+/),...forms];
    if(PART.some(w=>forms.some(f=>f.includes(w)))||words.some(w=>WORD.has(w)))return'rude';
    if(/(\d[ _.-]*){7,}/.test(n))return'number';
    if(words.some(w=>STAFF.has(w))||joined[0].startsWith('fnsquad'))return'staff';
    return''}})();
if(typeof module!=='undefined')module.exports={nameWhy};
