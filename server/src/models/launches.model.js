const axios = require("axios");

const lanchesDatabase = require("./launches.mongo");
const planets = require("./planets.mongo");

const DEFAULT_FLIGHT_NUMBER = 100;

const launch = {
  flightNumber: 100,
  mission: "Kepler Exploration X",
  rocket: "Explorer IS1",
  launchDate: new Date("December 27, 2030"),
  target: "Kepler-442 b",
  customers: ["ZTM", "NASA"],
  upcoming: true,
};

async function seedDefaultLaunch() {
  await saveLaunch(launch);
}

const LAUNCH_API_URL = "https://ll.thespacedevs.com/2.3.0/launches/";
const PAGE_SIZE = 100;
const MAX_PAGES = 3; // free tier is rate limited (~15 requests/hour)

async function populateLaunches() {
  console.log("Downloading launches data...");

  for (let page = 0; page < MAX_PAGES; page++) {
    const offset = page * PAGE_SIZE;

    const response = await axios.get(LAUNCH_API_URL, {
      params: { format: "json", limit: PAGE_SIZE, offset },
    });

    if (response.status !== 200) {
      console.log("Problem downloading launch data");
      throw new Error("Launch data download failed");
    }

    const results = response.data.results;

    for (const [i, doc] of results.entries()) {
      const launch = {
        flightNumber: offset + i + 1,
        mission: doc.name,
        rocket: doc.rocket?.configuration?.name,
        launchDate: new Date(doc.net),
        upcoming: new Date(doc.net) > new Date(),
        success: doc.status?.id === 3,
        customers: [doc.launch_service_provider?.name].filter(Boolean),
      };

      console.log(launch);
      await saveLaunch(launch);
    }

    if (!response.data.next) break;
  }
}

async function loadLaunchesData() {
  const firstLaunch = await findLaunch({
    flightNumber: 1,
    mission: "Sputnik 8K74PS | Sputnik 1",
    rocket: "Sputnik 8K74PS",
  });
  if (firstLaunch) {
    console.log("Launch data already loaded!");
  } else {
    await populateLaunches();
  }
}

async function findLaunch(filter) {
  return await lanchesDatabase.findOne(filter);
}

async function existsLaunchWithId(launchId) {
  return await findLaunch({
    flightNumber: launchId,
  });
}

async function getLatestFlightNumber() {
  const latestLaunch = await lanchesDatabase.findOne().sort("-flightNumber");

  if (!latestLaunch) {
    return DEFAULT_FLIGHT_NUMBER;
  }

  return latestLaunch.flightNumber;
}

async function getAllLaunches(skip, limit) {
  return await lanchesDatabase
    .find(
      {},
      {
        _id: 0,
        __v: 0,
      },
    )
    .skip(skip)
    .limit(limit);
}

async function saveLaunch(launch) {
  await lanchesDatabase.findOneAndUpdate(
    {
      flightNumber: launch.flightNumber,
    },
    launch,
    {
      upsert: true,
    },
  );
}

async function scheduleNewLaunch(launch) {
  const planet = await planets.findOne({
    keplerName: launch.target,
  });

  if (!planet) {
    throw new Error("No matching planet found");
  }

  const newFlightNumber = (await getLatestFlightNumber()) + 1;
  const newLaunch = Object.assign(launch, {
    success: true,
    upcoming: true,
    customers: ["Zero To Mastery", "NASA"],
    flightNumber: newFlightNumber,
  });

  await saveLaunch(newLaunch);
}

async function abortLaunchById(launchId) {
  const aborted = await lanchesDatabase.updateOne(
    {
      flightNumber: launchId,
    },
    {
      upcoming: false,
      success: false,
    },
  );

  return aborted.modifiedCount === 1;
}

module.exports = {
  loadLaunchesData,
  existsLaunchWithId,
  getAllLaunches,
  scheduleNewLaunch,
  abortLaunchById,
  seedDefaultLaunch,
};
