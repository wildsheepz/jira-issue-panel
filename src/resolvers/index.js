import Resolver from "@forge/resolver";
import api, { route } from "@forge/api";

const updateByPath = (obj, path, value) => {
  // 1. Clean the path (remove leading dots and split by dots)
  const keys = path.replace(/^\./, "").split(".");

  // 2. Navigate to the second-to-last key
  const lastKey = keys.pop();
  const pointer = keys.reduce((accumulator, key) => {
    // Create the path if it doesn't exist (optional)
    if (!accumulator[key]) accumulator[key] = {};
    return accumulator[key];
  }, obj);

  // 3. Set the final value
  pointer[lastKey] = value;
  return obj;
};

const resolver = new Resolver();

resolver.define("getGithubData", async ({ payload, context }) => {
  // to prevent race condition in case the property was updated while the page is loaded, 
  // we pull the latest json data and update the json path and return it to the caller to update the state
  try {
    const issueKey = context.extension.issue.key;

    const prop_key = "user_perms_github_data";
    const response2 = await api
      .asApp()
      .requestJira(route`/rest/api/3/issue/${issueKey}/properties/${prop_key}`);
    const data = await response2.json();
    // console.log("retrieve data", data.value);
    return data.value;
  } catch (error) {
    console.log(error);
    return {};
  }
});

resolver.define("updateGithubData", async ({ payload, context }) => {
  try {
    const issueKey = context.extension.issue.key;

    const prop_key = "user_perms_github_data";
    const newRetainStatus = payload.newRetainStatus;
    const jsonPath = payload.jsonPath;
    const response2 = await api
      .asApp()
      .requestJira(route`/rest/api/3/issue/${issueKey}/properties/${prop_key}`);
    const data = await response2.json();

    // data.value[jsonPath] = newRetainStatus;
    const newData = updateByPath(data.value, jsonPath, newRetainStatus);
    console.log(`returning data: ${JSON.stringify(newData)}`);

    const response = await api
      .asApp()
      .requestJira(
        route`/rest/api/3/issue/${issueKey}/properties/${prop_key}`,
        {
          method: "PUT",
          body: JSON.stringify(newData),
          headers: { "Content-Type": "application/json" },
        },
      );
    console.log(`Response: ${response.status} ${response.statusText}`);
    return newData;
  } catch (error) {
    console.log(error);
  }
});

export const handler = resolver.getDefinitions();
