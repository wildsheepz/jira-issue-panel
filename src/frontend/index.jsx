import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  DynamicTable,
  EmptyState,
  Text,
  Toggle,
  Heading,
  Stack,
  Spinner,
} from "@forge/react";
import { invoke, view, requestJira } from "@forge/bridge";

const App = () => {
  const [data, setData] = useState(null);
  const [updatingPermissionId, setUpdatingPermissionId] = useState(null);
  useEffect(() => {
    const fetchData = async () => {
      try {
        // 1. Wait for context to be available
        const context = await view.getContext();

        const permissions_data = await invoke("getGithubData", {}, context);
        setData(permissions_data);
      } catch (error) {
        console.error("Error fetching data:", error.message);
        setData("Error: " + error.message);
      }
    };

    fetchData();
  }, []);

  // async function to invoke fetch post function
  const updateGithubData = async (jsonPath, newRetainStatus) => {
    try {
      // 1. Wait for context to be available
      const context = await view.getContext();
      const refreshedData = await invoke(
        "updateGithubData",
        { newRetainStatus: newRetainStatus, jsonPath: jsonPath },
        context,
      );
      // console.log(`refreshedData: ${JSON.stringify(refreshedData)}`);
      // Finally, we update the component's state with our modified data copy.
      // This will trigger React to re-render the component and show the updated toggle state.
      setData(refreshedData);
    } catch (error) {
      console.error("Error updating property:", error.message);
    } finally {
      setUpdatingPermissionId(null);
    }
  };
  if (!data) {
    return <Spinner size="small" />;
  }
  try {
    const orgs = data.orgs;
    const allPermissions = [];

    // Iterate over each organization for the user.
    for (const orgName in orgs) {
      const org = orgs[orgName];

      // Process team memberships.
      if (org.teams) {
        for (const teamName in org.teams) {
          const team = org.teams[teamName];
          const retain = team.retain;
          allPermissions.push({
            id: `${orgName}-team-${teamName}`,
            organization: orgName,
            type: "Team",
            name: teamName,
            permission: "member", // Team membership is a binary grant
            retain: retain,
          });
        }
      }

      // Process direct repository permissions.
      if (org.direct_repos) {
        for (const repoName in org.direct_repos) {
          allPermissions.push({
            id: `${orgName}-repo-${repoName}`,
            organization: orgName,
            type: "Repository",
            name: repoName,
            permission: org.direct_repos[repoName].perms,
            retain: org.direct_repos[repoName].retain,
          });
        }
      }
    }
    // Configuration for the head of the DynamicTable.
    // Each object defines a column, its key, and how its cells should be rendered.
    const head = {
      cells: [
        {
          key: "organization",
          content: "Organization",
          width: 15,
        },
        {
          key: "type",
          content: "Type",
          width: 15,
        },
        {
          key: "name",
          content: "Name",
          width: 30,
        },
        {
          key: "permission",
          content: "Permission",
          width: 15,
        },
        {
          key: "action",
          content: "Retain/Revoke",
          width: 25,
        },
      ],
    };
    const handleToggle = (id) => {
      setUpdatingPermissionId(id);
      // Find the permission that was toggled from our derived list of all permissions.
      const permission = allPermissions.find((p) => p.id === id);
      if (!permission) {
        // If for some reason the permission isn't found, we'll log an error and exit.
        console.error("Could not find permission with id:", id);
        setUpdatingPermissionId(null);
        return;
      }

      // Determine the new approval status.
      const newRetainStatus = !permission.retain;

      // Construct the JSON path for the backend resolver to identify which property to update.
      let jsonPath = "";
      if (permission.type === "Team") {
        jsonPath = `.orgs.${permission.organization}.teams.${permission.name}.retain`;
      } else {
        // It's a 'Repository'
        jsonPath = `.orgs.${permission.organization}.direct_repos.${permission.name}.retain`;
      }

      // The UI update is now handled by the data returned from the backend in updateProperty.
      updateGithubData(jsonPath, newRetainStatus);
    };
    const rows = allPermissions.map((p) => {
      const isCurrentlyUpdating = p.id === updatingPermissionId;
      const anyUpdateInProgress = updatingPermissionId !== null;

      return {
        key: p.id,
        cells: [
          {
            key: "organization",
            content: <Text>{p.organization}</Text>,
          },
          {
            key: "type",
            content: <Text>{p.type}</Text>,
          },
          {
            key: "name",
            content: <Text>{p.name}</Text>,
          },
          {
            key: "permission",
            content: <Text>{p.permission}</Text>,
          },
          {
            key: "action",
            content: isCurrentlyUpdating ? (
              <Spinner size="small" />
            ) : (
              // The Toggle component allows the user to change the state.
              <Toggle
                isChecked={p.retain}
                onChange={() => handleToggle(p.id)}
                label={p.retain ? "Retain" : "Revoked"}
                isDisabled={anyUpdateInProgress}
              />
            ),
          },
        ],
      };
    });

    const emptyView = (
      <EmptyState
        header="No items found"
        description="Create an item to see it in the list."
        // Optional: Add an action button or other guidance
        // primaryAction={<Button ...>Create Item</Button>}
      />
    );
    return (
      <>
        <Stack space="space.100" alignInline="left">
          <DynamicTable
            head={head}
            rows={rows}
            rowsPerPage={50} // Makes the table scalable for up to 50 items or more.
            isRankable={true} // Disables drag-and-drop reordering.or null rows prop will display the emptyView
            emptyView={emptyView}
          />
          {/* FOR DEBUGGING: Display the raw data below the table */}
          {/* <Heading>Debug View</Heading>
          <Text>{JSON.stringify(allPermissions, null, 2)}</Text> */}
        </Stack>
      </>
    );
  } catch (error) {
    console.log(error);
    return (
      <>
        <Stack space="space.100" alignInline="left">
          <Text>Error!</Text>
          <Text>{error.message}</Text>
        </Stack>
      </>
    );
  }
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
