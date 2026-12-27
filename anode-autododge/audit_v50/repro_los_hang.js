// Reproduction du gel dans losFree (v3 ~ligne 3449, v29 ~ligne 4692) : cible a distance enorme.
const fs=require('fs');const src=fs.readFileSync('js/engine_v50.js','utf8');
let NOW=1700000000000;Date.now=()=>NOW;globalThis.__FILES={};globalThis.__READS={};
globalThis.File=class{constructor(p){}readText(){return '';}readBytes(){return '';}write(){}flush(){}close(){}exists(){return false;}};
globalThis.Config={configPath:'C:/test/save/configp.config',_c223:false};globalThis.__VB_ENGINE='both';
const i=src.indexOf('// ===== Velocity Brawl v50 : moteur de dodge');new Function(src.slice(i))();
const BRAIN=globalThis.__VB_BRAIN,CFG={vision:10,alwaysDodge:true,maxAngle:360};
const g={__bounds:{w:24,h:24}};for(let x=0;x<24;x++){g[x]={};for(let y=0;y<24;y++)g[x][y]={_c3033:false};}
const y=Number(process.argv[2]||'1e12');const t0=Date.now();
console.log('plan avec ennemi a y='+y+' ...');
const p=BRAIN.plan({mode:'generic',ownRange:1800,ownHp:4000,ownMaxHp:4000,_c1012:g,ownName:'colt'},
  {enemies:[{id:'e',name:'colt',x:1500,y:y,hpFrac:0.8,hp:3000,range:1200,visible:true}],items:[],zones:[]},[1500,1500],800,40,CFG);
console.log('fini en',Date.now()-t0,'ms','ang',p.ang,'goal',p.goal);
