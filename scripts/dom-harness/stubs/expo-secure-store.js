export async function getItemAsync(){return null}
export async function setItemAsync(){}
export async function deleteItemAsync(){}
export function isAvailableAsync(){return Promise.resolve(false)}
export default {getItemAsync,setItemAsync,deleteItemAsync,isAvailableAsync};
