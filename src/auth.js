
import 'dotenv/config';
import express from 'express';
import * as msal from '@azure/msal-node';

// Config
const config = {
    auth: {
        clientId: process.env.CLIENT_ID,
        authority: `https://login.microsoftonline.com/${process.env.TENANT_ID}`,
        clientSecret: process.env.CLIENT_SECRET,
    },
    system: {
        loggerOptions: {
            loggerCallback(loglevel, message, containsPii) {
                console.log(message);
            },
            piiLoggingEnabled: false,
            logLevel: msal.LogLevel.Info,
        }
    }
};

const cca = new msal.ConfidentialClientApplication(config);
const app = express();
const port = 3456; // Changed from 3000/5000 to avoid conflicts

// Scopes we need
const scopes = ["user.read", "mail.read", "mail.send"];

app.get('/auth/signin', async (req, res) => {
    const authCodeUrlParameters = {
        scopes: scopes,
        redirectUri: process.env.REDIRECT_URI,
    };

    try {
        const url = await cca.getAuthCodeUrl(authCodeUrlParameters);
        res.redirect(url);
    } catch (error) {
        console.log(JSON.stringify(error));
        res.status(500).send("Error generating auth url");
    }
});

app.get('/auth/callback', async (req, res) => {
    const tokenRequest = {
        code: req.query.code,
        scopes: scopes,
        redirectUri: process.env.REDIRECT_URI,
    };

    try {
        const response = await cca.acquireTokenByCode(tokenRequest);
        console.log("\nSuccess! Acquired Token:");
        console.log("Access Token:", response.accessToken.substring(0, 20) + "...");

        // TODO: Save this token to disk/db for the crawler to use
        // For prototype, we'll just show it
        res.send("Login Successful! You can close this window. Check terminal for token.");
    } catch (error) {
        console.log(error);
        res.status(500).send("Error acquiring token");
    }
});

app.listen(port, () => {
    console.log(`\nAuth Server running at http://localhost:${port}`);
    console.log(`Open http://localhost:${port}/auth/signin to login`);
});
