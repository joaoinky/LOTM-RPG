import rules from './rules.json';

export const human=rules.human;
export const statNames:string[]=Object.keys(human.attributes);
export const initial=(score=human.base):Record<string,number>=>Object.fromEntries(statNames.map(k=>[k,score]));
export const remaining=(values:Record<string,number>)=>human.budget-statNames.reduce((sum,k)=>sum+((values[k]??0)-human.base),0);
export function validInitial(values:Record<string,number>){
  return Object.keys(values).length===statNames.length && statNames.every(k=>{
    const n=values[k]??0;
    return Number.isInteger(n)&&n>=human.base&&n<=human.initialMax;
  }) && remaining(values)===0;
}
