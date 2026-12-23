export function useAuthRequest(){return [null,null,async()=>({type:"dismiss"})]}
export async function makeRedirectUri(){return "montewo://redirect"}
export async function exchangeCodeAsync(){return {accessToken:"",refreshToken:""}}
export function useAutoDiscovery(){return null}
export const ResponseType={Code:"code"};
export default {useAuthRequest,makeRedirectUri,exchangeCodeAsync,useAutoDiscovery,ResponseType};
