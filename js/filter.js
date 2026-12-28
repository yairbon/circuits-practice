// Pure filter engine: no DOM, so it can be tested in Node.
export const emptyFilter=()=>({mode:'multi',weeks:[],arch:[],src:[],topics:[],high:false,status:'all',text:''});
/** Applies a tap on week w according to the selection mode. */
export function tapWeek(f,w){
  if(f.mode==='single') return {...f,weeks:f.weeks.length===1&&f.weeks[0]===w?[]:[w]};
  if(f.mode==='range'){
    if(f.weeks.length!==1) return {...f,weeks:[w]};
    const [a,b]=[f.weeks[0],w].sort((x,y)=>x-y);
    return {...f,weeks:Array.from({length:b-a+1},(_,i)=>a+i)};
  }
  return {...f,weeks:f.weeks.includes(w)?f.weeks.filter(x=>x!==w):[...f.weeks,w].sort((a,b)=>a-b)};
}
const norm=s=>s.toLowerCase().replace(/['"׳״’`]/g,'').replace(/[-־‐-―_/,.:;()]+/g,' ');
/** Every typed word has to appear, in any order. A hyphen and a maqaf are the same as a space, and a leading ה may be missing in the text. */
export function matcher(text){const w=norm(text).split(/\s+/).filter(Boolean);return s=>{const h=norm(s);return w.every(x=>h.includes(x)||x.length>4&&x[0]==='ה'&&h.includes(x.slice(1)))}}
/** The questions keep the order of the pack: unit, then tutorial, lecture, homework.
 * names(q): the topics and theorems a question belongs to, so that they can be searched too. */
export function applyFilter(qs,f,{progress={},errors={},names=()=>''}={}){
  const has=(l,v)=>!l.length||l.includes(v),t=f.text.trim()&&matcher(f.text);
  return qs.filter(q=>has(f.weeks,q.week)&&has(f.arch,q.exam_archetype)&&has(f.src,q.source.type)
    &&(!f.topics.length||q.topics.some(x=>f.topics.includes(x)))
    &&(!f.high||q.exam_frequency==='high')
    &&(f.status==='all'||(f.status==='new'?!progress[q.id]:errors[q.id]?.status==='open'))
    &&(!t||t([q.title,q.source.label,q.body,q.id,names(q)].join(' '))));
}
