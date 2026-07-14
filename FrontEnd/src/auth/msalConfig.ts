import { PublicClientApplication, type Configuration } from "@azure/msal-browser";
import { ENTRA_API_SCOPE, ENTRA_AUTHORITY, ENTRA_CLIENT_ID } from "../app/constants";

const msalConfig: Configuration = {
  auth: {
    clientId: ENTRA_CLIENT_ID,
    authority: ENTRA_AUTHORITY,
    redirectUri: window.location.origin
  },
  cache: {
    cacheLocation: "sessionStorage"
  }
};

export const msalInstance = new PublicClientApplication(msalConfig);

export const loginRequest = {
  scopes: ENTRA_API_SCOPE ? [ENTRA_API_SCOPE] : []
};
