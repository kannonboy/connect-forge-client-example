import util from 'util';

export default function routes(app, addon) {

  /**
   * Example route using the Connect HTTP client to fetch user info from Jira Cloud.
   * The HTTP client is initialised to authenticate as the user identified by the `accountId` path parameter.
   */
  app.get('/connect/user/:accountId', async (req, res) => {
    try {
      const { accountId } = req.params;
      const installation = await getInstallation();
      if (!installation) {
        res.json({ message: "No installations found — please ensure the app has been installed into a Jira site." });
        return;
      }
      const { clientKey } = installation;

      const connectHttpClient = addon.httpClient({
        clientKey: clientKey,
        userAccountId: accountId
      });
      const connectHttpGet = util.promisify(connectHttpClient.get.bind(connectHttpClient));
      const response = await connectHttpGet("/rest/api/3/myself");

      res.json(JSON.parse(response.body));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  /**
   * Example route using the Connect HTTP client to fetch user info from Jira Cloud.
   * The HTTP client is initialised to authenticate as the app's dedicated user.
   */
  app.get('/connect/user', async (req, res) => {
    try {
      const installation = await getInstallation();
      if (!installation) {
        res.json({ message: "No installations found — please ensure the app has been installed into a Jira site." });
        return;
      }
      const { clientKey } = installation;

      const connectHttpClient = addon.httpClient({
        clientKey: clientKey
      });
      const connectHttpGet = util.promisify(connectHttpClient.get.bind(connectHttpClient));
      const response = await connectHttpGet("/rest/api/3/myself");

      res.json(JSON.parse(response.body));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  /**
   * Example route using the Forge HTTP client to fetch user info from Jira Cloud.
   * The HTTP client is initialised to authenticate as the app's dedicated user.
   */
  app.get('/forge/user', async (req, res) => {
    try {
      const { accountId } = req.params;
      const installation = await getInstallation();
      if (!installation) {
        res.json({ message: "No installations found — please ensure the app has been installed into a Jira site." });
        return;
      }
      const { installationId } = installation;
      const http = await addon.forgeHttpClientAsAppForInstallation(installationId);
      const httpGet = util.promisify(http.get.bind(http));
      const response = await httpGet({ url: "/rest/api/3/myself" });

      res.json(JSON.parse(response.body));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  /**
   * Route to handle Forge app installation events.
   * 
   * Note: this route must be called by Jira before the Forge HTTP client can be used. There can sometimes be a delay
   * of up to a minute after installation before this event is sent.
   */
  app.post("/installed-forge", addon.authenticateForge(), async (req, res) => {
    // return an empty success response
    res.json({ success: true });
  });

  /**
   * Route to handle Forge app refresh token events.
   */
  app.post("/token", addon.authenticateForge(), async (req, res) => {
    // return an empty success response
    res.json({ success: true });
  });

  /**
   * Helper function retrieving the first active installation, or null if the app has not yet been installed.
   * If multiple installations exist, a warning is logged and the first one is returned.
   */
  async function getInstallation() {
    const store = addon.settings;
    const installations = await store.getAllClientInfos();
    if (installations.length === 0) {
      console.warn("No installations found.");
      return null;
    }
    if (installations.length > 1) {
      console.warn(
        "Multiple installations found, using the first one. This may not be the intended installation."
      );
    }
    return installations[0];
  }

  /**
   * Example route to render a hello world page.
   */
  app.get('/', (req, res) => {
      // Rendering a template is easy; the render method takes two params: the name of the component or template file, and its props.
      // Handlebars and jsx are both supported, but please note that jsx changes require `npm run watch-jsx` in order to be picked up by the server.
      res.render(
        'hello-world.hbs', // change this to 'hello-world.jsx' to use the Atlaskit & React version
        {
          title: 'Connect Forge Client Example'
          //, issueId: req.query['issueId']
          //, browserOnly: true // you can set this to disable server-side rendering for react views
        }
      );
  });  

}
