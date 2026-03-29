import { OAuth2Client } from 'google-auth-library';
import fs from 'fs';
import http from 'http';
import { URL } from 'url';
import open from 'open';

const SCOPES = [
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/userinfo.profile',
];

export interface AuthOptions {
  credentialsPath: string;
  tokenPath: string;
  disableTokenSaving?: boolean;
}

export async function authenticate(options: AuthOptions): Promise<OAuth2Client> {
  const { credentialsPath, tokenPath, disableTokenSaving } = options;

  if (!fs.existsSync(credentialsPath)) {
    throw new Error(
      `credentials.json not found at ${credentialsPath}. ` +
        `Download it from Google Cloud Console: ` +
        `https://console.cloud.google.com/apis/credentials`
    );
  }

  const content = fs.readFileSync(credentialsPath, 'utf-8');
  const credentials = JSON.parse(content);
  const credentialData = credentials.installed || credentials.web;
  if (!credentialData) {
    throw new Error(
      'Invalid credentials file format. Expected "installed" or "web" key. ' +
      'Download a valid OAuth client ID from Google Cloud Console.'
    );
  }
  const { client_id, client_secret } = credentialData;
  const oauth2Client = new OAuth2Client(client_id, client_secret, 'http://localhost');

  // Try loading cached token
  if (fs.existsSync(tokenPath)) {
    const token = JSON.parse(fs.readFileSync(tokenPath, 'utf-8'));
    oauth2Client.setCredentials(token);

    if (token.expiry_date && token.expiry_date > Date.now()) {
      return oauth2Client;
    }

    // Try refresh
    if (token.refresh_token) {
      try {
        const { credentials: refreshed } = await oauth2Client.refreshAccessToken();
        oauth2Client.setCredentials(refreshed);
        if (!disableTokenSaving) {
          fs.writeFileSync(tokenPath, JSON.stringify(refreshed), { mode: 0o600 });
        }
        return oauth2Client;
      } catch {
        // Fall through to browser flow
      }
    }
  }

  return startBrowserFlow(client_id, client_secret, tokenPath, disableTokenSaving);
}

async function startBrowserFlow(
  clientId: string,
  clientSecret: string,
  tokenPath: string,
  disableTokenSaving?: boolean
): Promise<OAuth2Client> {
  return new Promise((resolve, reject) => {
    const server = http.createServer();

    server.listen(0, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Failed to start local auth server'));
        return;
      }

      const port = address.port;
      const redirectUri = `http://localhost:${port}/callback`;
      const oauth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);

      const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: SCOPES,
        prompt: 'consent',
      });

      server.on('request', async (req, res) => {
        try {
          const url = new URL(req.url!, `http://localhost:${port}`);
          if (url.pathname !== '/callback') {
            res.writeHead(404);
            res.end('Not found');
            return;
          }

          const code = url.searchParams.get('code');
          if (!code) {
            res.writeHead(400);
            res.end('Missing authorization code');
            return;
          }

          const { tokens } = await oauth2Client.getToken(code);
          oauth2Client.setCredentials(tokens);

          if (!disableTokenSaving) {
            fs.writeFileSync(tokenPath, JSON.stringify(tokens), { mode: 0o600 });
          }

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(
            '<html><body><h1>Authentication successful!</h1>' +
              '<p>You can close this tab.</p></body></html>'
          );

          server.close();
          resolve(oauth2Client);
        } catch (err) {
          res.writeHead(500);
          res.end('Authentication failed');
          server.close();
          reject(err);
        }
      });

      console.error('Opening browser for Google authentication...');
      open(authUrl).catch(() => {
        console.error(`Could not open browser. Visit this URL manually:\n${authUrl}`);
      });
    });
  });
}
