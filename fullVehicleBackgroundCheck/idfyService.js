const axios = require("axios");
const { v4: uuidv4 } = require("uuid");
const { isTestMode } = require("../utils");
const db = require("../_helpers/db");
const config = require("../config.json");


async function initiateVehicleBackgroundCheck(rc_number, userId) {
  const task_id = uuidv4();
  const group_id = uuidv4();
  const dummyData = { rc_number };

  const isDummy = isTestMode(userId, dummyData, 0);
  const API_KEY = isDummy
    ? "Aatheshanalytics-sandbox-Vd9lo"
    : "5121bb3c-38e3-4b31-aece-7690a5ff6cd8";

  const postResponse = await axios.post(
    "https://eve.idfy.com/v3/tasks/async/generate/ind_vehiclear",
    {
      task_id,
      group_id,
      data: {
        rc_number,
        risk_report: true,
      },
    },
    {
      headers: {
        "account-id": config.validateAPIDetails.IDFY_ACCOUNT_ID,
        "api-key": config.validateAPIDetails.IDFY_API_KEY,
        "Content-Type": "application/json",
      },
    }
  );

  const { request_id } = postResponse.data;

  const getResponse = await axios.get(
    `https://eve.idfy.com/v3/tasks?request_id=${request_id}`,
    {
      headers: {
          "account-id": config.validateAPIDetails.IDFY_ACCOUNT_ID,
          "api-key": config.validateAPIDetails.IDFY_API_KEY,
      },
    }
  );

  await db.FullVehicleBackgroundCheck.create({
    user_id: userId,
    task_id,
    group_id,
    rc_number,
    risk_report: true,
    request_id,
    initial_response: JSON.stringify(postResponse.data),
    final_response: JSON.stringify(getResponse.data),
    status: getResponse.data.status,
  });

  return getResponse.data;
}

module.exports = {
  initiateVehicleBackgroundCheck,
};
