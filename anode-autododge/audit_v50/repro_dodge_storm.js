const fs=require('fs');const src=fs.readFileSync('js/engine_v50.js','utf8');
let NOW=1700000000000;Date.now=()=>NOW;
globalThis.__FILES={};globalThis.__READS={};
globalThis.File=class{constructor(p,m){this.p=p;}readText(){return '';}readBytes(){return '';}write(){}flush(){}close(){}exists(){return false;}};
globalThis.Config={configPath:'C:/test/save/configp.config',_c223:false};globalThis.__VB_ENGINE='both';
const i=src.indexOf('// ===== Velocity Brawl v50 : moteur de dodge');new Function(src.slice(i))();
const T=globalThis.__VB_TEST,CFG={vision:10,alwaysDodge:true,maxAngle:360};
const g={__bounds:{w:24,h:24}};for(let x=0;x<24;x++){g[x]={};for(let y=0;y<24;y++)g[x][y]={_c3033:false};}
const which=process.argv[2];
globalThis.__VB_AUTOMOVE=true;globalThis.__VB_AUTODODGE=(which.endsWith('_ad'));
function mkState(extra){return Object.assign({mode:'generic',ownRange:1800,ownHp:4000,ownMaxHp:4000,_c2892:'own',ownTeam:1,ownName:'colt',_c1012:g,Projectiles:{}},extra||{});}
let st,pos=[1500,1500],spd=800,rad=40;
if(which.startsWith('nanproj')){st=mkState({Projectiles:{b0:{speed:1500,maxRange:1500,owner:9,_c3011:[NaN,1500],_c2353:0,_c2932:NOW-10,_c2047:30,damage:900},b1:{speed:0,maxRange:NaN,owner:9,_c3011:[1600,1500],_c2353:NaN,_c2932:NOW-10,_c2047:Infinity,damage:900}}});}
else if(which.startsWith('hugeproj')){st=mkState({Projectiles:{b0:{speed:1500,maxRange:1e12,owner:9,_c3011:[1600,1500],_c2353:0,_c2932:NOW-10,_c2047:1e12,damage:900}}});}
else if(which.startsWith('ownnan')){pos=[NaN,NaN];st=mkState({});}
else if(which.startsWith('ownhuge')){pos=[1e12,1500];st=mkState({});}
else if(which.startsWith('nestedpos')){st=mkState({Players:{p0:{id:'e',name:'colt',position:{x:NaN,y:1500},hp:3000,maxHp:4000,team:2,range:1200}}});}
else {st=mkState({});}
NOW+=100;const t0=Date.now();
const a=T.DODGE(st,null,null,pos,spd,rad,CFG);
console.log(which,'dir=',a,'fallback=',globalThis.__VB_BRAIN_FALLBACK,'T=',Date.now()-t0,'lastGoal=',globalThis.__VB_LAST&&globalThis.__VB_LAST.move&&globalThis.__VB_LAST.move.goal);
