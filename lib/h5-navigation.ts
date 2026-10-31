export type NavigationAction = {type:"push"|"replace"; page:number}|{type:"back"};
export function nextNavigation(stack:number[], action:NavigationAction):number[] {
  if(action.type==="back")return stack.length>1?stack.slice(0,-1):[0];
  if(stack.at(-1)===action.page)return stack;
  return action.type==="replace"?[...stack.slice(0,-1),action.page]:[...stack,action.page];
}
export function validNavigation(value:unknown):value is number[] {
  return Array.isArray(value)&&value.length>0&&value.length<=200&&value.every(page=>Number.isInteger(page)&&page>=0&&page<=17);
}
