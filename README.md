# Connect Forge Client Example

This is a Node.js app demonstrating how to use a hybrid **Atlassian Forge** + **Atlassian Connect** to authenticate requests to Jira Cloud. It showcases how to using both the Connect HTTP client and the Forge HTTP client for different authentication scenarios, including impersonating the app's system users and real end-users. 

⚠️ **Note:** This app exposes unauthenticated routes and is **for demonstration purposes only** — do not deploy it to a production environment. ⚠️

## Installation & Setup

### Prerequisites
- [Node.js](http://nodejs.org/) 22.x and npm
- The Forge CLI and a Jira Cloud site for testing ([get these here](https://developer.atlassian.com/platform/forge/getting-started/#before-you-begin))
- [ngrok](https://ngrok.com) or a similar tunneling solution to expose a local port to the public internet

### Quick start

1. **Clone the repository**
```bash
git clone <repository-url>
cd connect-forge-client-example
```

2. **Install dependencies**
```bash
npm install
```

3. **Start your tunnel**

To test the app with Jira Cloud, you need a publicly accessible URL. [ngrok](https://ngrok.com) provides a free tunnel service to expose your local port. Run the tunnel command in another terminal window:

```bash
ngrok http 3000
```

This will open a tunnel listening on port 3000 (which is the default for the app) and output a public URL similar to: `https://abc123def456.ngrok.io`

Now your local app is accessible from Jira Cloud at the ngrok URL. Remember to update the URL whenever you restart ngrok, as it will change (unless you use a paid ngrok plan with custom domains).

**Note:** You will need to pass the public URL of your app as an environment variable (`AC_LOCAL_BASE_URL`) when starting the app server and running Forge CLI commands.

4. **Run the app**

```bash
AC_LOCAL_BASE_URL=https://abc123def456.ngrok.io npm run watch
```
The app will start on `http://localhost:3000`

5. **Register your Forge app**

Registration creates a copy of the Forge app in your [developer space](https://developer.atlassian.com/console/myapps/).

```bash
AC_LOCAL_BASE_URL=https://abc123def456.ngrok.io forge register
```

6. **Deploy your Forge app**

Run the following command and follow the prompts to deploy your app:

```bash
AC_LOCAL_BASE_URL=https://abc123def456.ngrok.io forge deploy
```

7. **Install your Forge app**

Run the following command and follow the prompts to install it in your test Jira site:

```bash
AC_LOCAL_BASE_URL=https://abc123def456.ngrok.io forge install
```

⚠️ **Note:** This app is a demonstration designed app to work with a single Jira cloud site. Installing it into multiple sites will result in undefined behaviour. 

8. **Wait for the Forge installation webhook**

After a brief period you will see a request to `/installed-forge` in the console logs. Once this request has occurred your remote service will be ready to make authenticated requests to Jira.

9. **Use the example routes to make requests to Jira**

The following routes all retrieve a user profile from Jira using the [myself](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-myself/#api-group-myself) REST API and return it in the response:

- `http://localhost:3000/connect/user` impersonates the app's dedicated system user, using the Connect authentication protocol
- `http://localhost:3000/connect/user/$ACCOUNT_ID` impersonates the user specified by `$ACCOUNT_ID`, using the Connect authentication protocol
- `http://localhost:3000/forge/user` impersonates the app's dedicated system user, using the Forge Remote authentication protocol

## Architecture

### Connect on Forge

This app runs on the Forge platform but uses the Connect protocol for some operations. The manifest includes:

```yaml
connect:
  key: my-app
  remote: connect
  authentication: jwt
```

This configuration allows the app to use Connect endpoints and authentication, and leverage both Forge and Connect HTTP clients

## Key Components

### 1. Atlassian Connect Express

The app uses [atlassian-connect-express](https://bitbucket.org/atlassian/atlassian-connect-express), a Node.js library that handles:
- JWT authentication
- Installation verification
- HTTP client initialization

### 2. Manifest Configuration

`manifest.yml` is a [Forge app manifest](https://developer.atlassian.com/platform/forge/manifest/) and defines:
- **Endpoints**: Routes for Forge lifecycle events (these are declared in /routes/index.js)
- **Permissions**: Required scopes for Jira API access
- **Remotes**: Base URL for the Connect remote
- **Modules**: Triggers for app installation and token refresh

### 3. Routes

The app provides multiple example endpoints demonstrating different authentication approaches.

## API Endpoints

### 1. Home Page
```
GET /
```
Renders the hello-world page with information about the app.

### 2. Connect HTTP Client - As Specific User
```
GET /connect/user/:accountId
```

**Description**: Fetches user information from Jira Cloud, authenticating as a specific user identified by their `accountId`.

**How it works**:
- Extracts the `accountId` path parameter
- Retrieves the first active installation and extracts the `clientKey` property stored during installation
- Initializes `addon.httpClient()` with both the `clientKey` and `userAccountId` parameters
- Makes an authenticated request to `/rest/api/3/myself`

**Example Request**:
```bash
curl http://localhost:3000/connect/user/555555:ffffffff-aaaa-bbbb-cccc-777777777777
```

**Response**:
```json
{
  "self": "https://jira.example.com/rest/api/3/user?accountId=555555:ffffffff-aaaa-bbbb-cccc-777777777777",
  "accountId": "555555:ffffffff-aaaa-bbbb-cccc-777777777777",
  "emailAddress": "user@example.com",
  "displayName": "Example User",
  ...
}
```

### 3. Connect HTTP Client - As App User
```
GET /connect/user
```

**Description**: Fetches the app's dedicated user information from Jira Cloud. The HTTP client authenticates using only the `clientKey`, without specifying a `userAccountId`.

**How it works**:
- Retrieves the first active installation
- Initializes `addon.httpClient()` with only the `clientKey`
- Makes an authenticated request to `/rest/api/3/myself` as the app's user

**Example Request**:
```bash
curl http://localhost:3000/connect/user
```

### 4. Forge HTTP Client - As App User
```
GET /forge/user
```

**Description**: Fetches user information using the Forge HTTP client, which authenticates as the Forge app for a specific installation.

**How it works**:
- Retrieves the first active installation to get the `installationId`
- Calls `addon.forgeHttpClientAsAppForInstallation(installationId)` to get a Forge-authenticated HTTP client
- Makes an authenticated request to `/rest/api/3/myself`

**Example Request**:
```bash
curl http://localhost:3000/forge/user
```

### 5. Forge Lifecycle Events
```
POST /installed-forge
POST /token
```

**Description**: Protected endpoints that handle Forge lifecycle events. These routes are automatically called by Jira:

- `/installed-forge`: Called when the app is installed into a Jira site
- `/token`: Called periodically to refresh the Forge app's authentication token

**Important Note**: The `/installed-forge` endpoint must be called by Jira before the Forge HTTP client can be used. There can sometimes be a delay of up to a minute after installation before this event is sent.

## Authentication Methods Explained

### Connect HTTP Client (`addon.httpClient`)

**When to use**: When you need to authenticate requests to Jira as a specific user or as the Connect app's dedicated user.

**Signature**:
```javascript
const client = addon.httpClient({
  clientKey: 'client-key',
  userAccountId: 'optional-account-id'
});
```

**Parameters**:
- `clientKey` (required): The unique identifier for the Jira installation
- `userAccountId` (optional): The Jira user account ID to authenticate as. If provided, requests are made as that user. If omitted, requests are made as the app's dedicated user.

**Use Cases**:
- Act on behalf of a specific user
- Act as the app's service user
- REST API calls to Jira

### Forge HTTP Client (`addon.forgeHttpClientAsAppForInstallation`)

**When to use**: When running on Forge and you need to authenticate requests to Jira as the Forge app for a specific installation.

**Signature**:
```javascript
const client = await addon.forgeHttpClientAsAppForInstallation(installationId);
```

**Parameters**:
- `installationId` (required): The unique identifier for the Forge installation

**Use Cases**:
- Forge runtime operations
- Accessing Jira APIs from Forge
- Installation-specific operations

**Important**: This method requires the `/installed-forge` endpoint to have been called by Jira.

## Development

### Project Structure

```
.
├── app.js                     # Express app entry point
├── routes/
│   └── index.js               # All route handlers
├── views/
│   ├── hello-world.hbs        # Handlebars template (default)
│   ├── hello-world.jsx        # React template (alternative)
│   └── layout.hbs             # Base layout
├── public/
│   ├── css/                   # CSS stylesheets
│   └── js/                    # Client-side JavaScript
├── manifest.yml               # Forge manifest
├── atlassian-connect.json     # Connect descriptor
├── config.json                # Configuration
└── package.json               # Dependencies
```

## Key Configuration Files

### `manifest.yml`
Defines the Forge app configuration, including:
- App ID and Connect key
- Endpoints and their authentication requirements
- Permissions and scopes
- Environment variables

### `atlassian-connect.json`
Defines the Connect descriptor, including:
- App metadata (key, name, description)
- Base URL
- Authentication type
- Required scopes

### `config.json`
Node.js configuration, including:
- Port number
- Database configuration (SQLite by default)
- Error templates
- Whitelist of allowed Jira domains

## Troubleshooting

### "No installations found"
**Cause**: The app has not been installed into a Jira site.
**Solution**: Install the app into your Jira instance through the Atlassian Marketplace or by providing the manifest URL.

### "Forge token is not available"
**Cause**: The `/installed-forge` endpoint has not been called by Jira yet.
**Solution**: This can take up to a minute after installation. Wait and try again, or manually trigger installation events if testing locally.

### JWT authentication failures
**Cause**: The JWT token is invalid or expired.
**Solution**: Ensure the `atlassian-connect-express` middleware is properly configured and the request includes a valid JWT token.

### Database errors
**Cause**: SQLite database is locked or corrupted.
**Solution**: Delete `store.db` and restart the app to recreate the database.

## License

This project is licensed under the Apache License 2.0 — see the LICENSE file for details.

## Learning Resources

- [Atlassian Connect Express Documentation](https://bitbucket.org/atlassian/atlassian-connect-express)
- [Jira REST API Documentation](https://developer.atlassian.com/cloud/jira/platform/rest/v3/)
- [Forge Documentation](https://developer.atlassian.com/platform/forge/)
- [Connect on Forge Documentation](https://developer.atlassian.com/platform/adopting-forge-from-connect/how-to-adopt/)

## Support

For issues or questions:
1. Check the [atlassian-connect-express repository](https://bitbucket.org/atlassian/atlassian-connect-express)
2. Review the [Atlassian Developer Community](https://community.developer.atlassian.com/)
