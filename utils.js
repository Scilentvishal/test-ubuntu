const db = require("./_helpers/db");
const { getPrice } = require("./_helpers/priceHelper");
// const fetch = require('node-fetch');
const tempResponseData = require("./api-dummy-response");

const OpenAI = require("openai");
const config = require("./config.json");
const { default: axios } = require("axios");

const openai = new OpenAI({
  apiKey:
    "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", // Keep this in .env
});

function isDemoOrDummyEmail(email) {
  const lowerCaseEmail = email.toLowerCase(); // Convert the email to lowercase for case-insensitive comparison
  const isDemo =
    lowerCaseEmail.includes("demo") || lowerCaseEmail.includes("dummy");
  return isDemo;
}
const safeParseJSON = (data) => {
  try {
    return JSON.parse(data);

  } catch (error) {
    return {}; // Return empty object if parsing fails
  }
};

const refundBalance = async (user_id, type) => {
  try {
    if (!user_id || !type) {
      throw new Error("user_id and type are required.");
    }

    // Get the refund price using the getPrice function
    const apiPrice = await getPrice(type, user_id);

    // Fetch the user's account
    const account = await db.Account.findByPk(user_id);

    // If the account doesn't exist, throw an error
    if (!account) {
      throw new Error("Account not found.");
    }

    // Update the available credit in the user's account
    account.availableCredit += apiPrice;

    // Save the updated account
    await account.save();

    return { success: true, message: "Balance refunded successfully." };
  } catch (error) {
    console.error(error);
    // Return error details
    return {
      success: false,
      message: error.message || "An error occurred during the refund process.",
    };
  }
};

function getEndpoint(type) {
  const endpoints = {
    PAN: "panAllInOne",
    PAN_ALL_IN_ONE: "panAllInOne",
    DL: "drivingLicenceV2",
    GST: "gstinDetailSearch",
    VOTER: "searchVoterId",
    AADHAR_BASIC: "aadhaarValidation/V2",
    GEN_AADHAR_OTP: "aadhaarVerification/requestOtp",
    AADHAR_INITIAL: "aadhaarVerification",
    AADHAR_OTP: "aadhaarVerification/submitOtp",
    RC: "vehicleRcV6",
    CREDIT_SCORE: "creditScoreCheckV3",
    UDYAM: "msmeUdyamDetails",
    PASSPORT: "passportVerify",
    COMPANYDETAILS: "get/companyDetailsV1",
    COMPANY_SUITE: "companySuite",
    COMPANY_DIRECTORS: "get/companyDirectorV1",
    MOBILE_TO_EPFO: "epfo/searchByMobile",
    MOBILE_TO_UDYAM_NUMBER: "mobileToUdyam",
    PAN_TO_UDYAM: "pan-to-msme",
    MOBILE_TO_UAN: "mobile-to-uan",
    EMPLOYMENT_HISTORY_BY_UAN: "employment-history-by-uan",
    VEHICLE_DATA: "vehicleRcV6",
    VEHICLE_CHALLAN: "vehicle-challan-masked-detailed",
    COMPANY_NAME_WITH_CIN: "companySearch",
    MOBILE_VERIFICATION: "mobile-profile",
    AML_VERIFICATION: "amlVerification",
    allinone_verification: "allinoneVerification",
    CRIME: "crime",
    bgv: "BGV",
    Hallmark_Verification: "huid-verification",
    Full_Vehicle_Background_Check: "full-vehicle-background-check",
    company_data_download: "company-data-download"
  };

  return endpoints[type] || null;
}

/**
 * Returns hardcoded dummy response for test mode
 */
function getDummyResponse(type) {
  return tempResponseData[type] || {};
}
function isTestMode(account, requestData, status) {
  const testValues = [
    "ABCDE1234F",
    "123456789123",
    "ABC1234567",
    "MH-1220220013027",
    "AB12CD3456",
    "AB12CD3456",
    "MH05DS4747",
    "9999999999",
    "22AAAAA0000A1Z5",
    "L12345MH2000PLC123456",
    "UDYAM-MH-12-0001234",
    "9876543210",
    "10056XXXXXXX",
    "DL01-20221234567",
    "440201",
    "GOOGLE CERAMICS PRIVATE LIMITED",
    "DHEPS7028N",
    "123456789012",
    "12345678"
  ];

  function containsTestValue(obj) {
    if (typeof obj !== "object" || obj === null) {
      return false;
    }

    return Object.values(obj).some((value) => {
      if (typeof value === "object") {
        return containsTestValue(value); // Recursive check for nested objects
      }
      return testValues.includes(String(value).toUpperCase());
    });
  }

  return status === 1 || containsTestValue(requestData);
}

function getGenderFullName(genderAbbreviation) {
  switch (genderAbbreviation?.toUpperCase()) {
    case "M":
      return "Male";
    case "F":
      return "Female";
    default:
      return "Unknown"; // Handles cases where input is undefined, null, or not "M"/"F"
  }
}

function formatDateToYYYYMMDD(date) {
  const d = new Date(date);
  if (isNaN(d.getTime())) {
    throw new Error("Invalid date provided");
  }
  return (
    d.getFullYear() +
    String(d.getMonth() + 1).padStart(2, "0") +
    String(d.getDate()).padStart(2, "0")
  );
}
async function generateAISummery(prompt) {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
  });

  const summary = response.choices?.[0]?.message?.content;
  return summary;
}
const systemMessage = `
You are an expert social media analyst. Your task is to summarize a user's social media presence 
using the latest available public information. Follow these rules strictly:

1. Conduct thorough searches across all major platforms
2. Summarize key findings, notable activity, and follower counts if available
3. Return results in this exact JSON format without any additional commentary or tags:
{
  "summary": "A concise narrative of findings, including negative results",
  "profiles": {
    "linkedin": "URL or null",
    "facebook": "URL or null",
    "instagram": "URL or null",
    "twitter": "URL or null",
    "youtube": "URL or null",
    "github": "URL or null",
    "other": []
  }
}
4. Include multiple LinkedIn URLs in an array if more than one profile is found
5. DO NOT include any <think> tags, explanations, or markdown code blocks
`;

const callPerplexity = async ({ data, temperature = 0.3, max_tokens = 2000 }) => {
  try {
    const userMessage = `Tell me details about ${data.name || ""} ${data.surname || ""} ${data.establishment_name || ""}  ${data.address || ""} in below format:\n\n1. Conduct thorough searches across all major platforms\n2. Return results in this exact JSON format without any additional commentary or tags:\n{\n  \"summary\": \"A concise deatils of person, including negative results\",\n  \"profiles\": {\n    \"linkedin\": \"URL or null\",\n    \"facebook\": \"URL or null\",\n    \"instagram\": \"URL or null\",\n    \"twitter\": \"URL or null\",\n    \"youtube\": \"URL or null\",\n    \"github\": \"URL or null\",\n    \"other\": []\n  }\n}\n3. Include follower counts and notable activity when available\n4. DO NOT include any <think> tags or analysis commentary in the response\n5. Return ONLY the raw JSON object without any additional text`;
    const response = await axios.post(
      `${config.perplexityDetails.url}chat/completions`,
      {
        model: config.perplexityDetails.model,
        messages: [
          // { role: "system", content: systemMessage },
          { role: "user", content: userMessage }
        ],
        max_tokens,
        temperature
      },
      {
        headers: {
          Authorization: `Bearer ${config.perplexityDetails.key}`,
          "Content-Type": "application/json"
        }
      }
    );

    let content = response.data?.choices?.[0]?.message?.content || "";

    // Clean unwanted wrapping (markdown, <think>, etc.)
    content = content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    content = content.replace(/^```json|```$/g, '').trim();

    return content;
  } catch (error) {
    console.error("Error calling Perplexity:", error?.response?.data || error.message);
    throw new Error("Failed to get response from Perplexity API.");
  }
};

const getSocialData = async (data) => {
  try {
    const result = await callPerplexity({ data });
    let parsed;

    try {
      parsed = JSON.parse(result);
    } catch (e) {
      console.warn("API did not return strict JSON, attempting to repair...");
      parsed = JSON.parse(result.replace(/(\r\n|\n|\r)/gm, ""));
    }

    // Ensure structure is always present
    parsed = {
      summary: parsed.summary || "No social presence found.",
      profiles: {
        linkedin: parsed.profiles?.linkedin || null,
        facebook: parsed.profiles?.facebook || null,
        instagram: parsed.profiles?.instagram || null,
        twitter: parsed.profiles?.twitter || null,
        youtube: parsed.profiles?.youtube || null,
        github: parsed.profiles?.github || null,
        other: parsed.profiles?.other || []
      }
    };

    return parsed;
  } catch (error) {
    console.error("Error parsing social data response:", error.message);
    throw error;
  }
};



function formatVehicleBackgroundCheck(data) {
  if (!data || data.code !== 200 || !data.result?.extraction_output) {
    return "No valid data available.";
  }

  const output = data.result.extraction_output;

  // RC Details
  const rc = output.rc_details?.details?.[0] ?? {};
  const rcDetails = `
🧾 RC Details:
Owner Name: ${rc.owner_name ?? 'N/A'}
Father Name: ${rc.father_name ?? 'N/A'}
Registration No: ${rc.registration_number ?? 'N/A'}
Fuel Type: ${rc.fuel_type ?? 'N/A'}
Vehicle Class: ${rc.vehicle_class ?? 'N/A'}
Vehicle Model: ${rc.manufacturer_model ?? 'N/A'}
Color: ${rc.colour ?? 'N/A'}
Manufacturing Year: ${rc.m_y_manufacturing ?? 'N/A'}
Registration Date: ${rc.registration_date ?? 'N/A'}
RTO: ${rc.registered_place ?? 'N/A'}
Status: ${rc.status_verification ?? 'N/A'}
`;

  // Application Status
  const applications = output.application_status_details?.details ?? [];
  const applicationDetails = applications.map((app, i) => `
📄 Application ${i + 1}:
Number: ${app.application_number ?? 'N/A'}
Purpose: ${app.transaction_purpose ?? 'N/A'}
Date: ${app.transaction_date ?? 'N/A'}
Status: ${app.transaction_status ?? 'N/A'} `).join('\n');

  // Blacklist/NOC Details
  const blacklist = output.blacklist_noc_details?.details?.[0] ?? {};
  const blacklistDetails = `
🚫 Blacklist / NOC Details:
Status: ${blacklist.blacklist_status ?? 'N/A'}
NOC Details: ${blacklist.noc_details ?? 'N/A'}
`;

  // Challan Info
  const challans = output.challan_info?.details?.[0] ?? {};
  const challanSummary = challans.summary ?? {};
  const challanDetails = challans.challan_details?.map((ch, i) => `
🚓 Challan ${i + 1}:
Name: ${ch.accused_name ?? 'N/A'}
Offense: ${ch.offense_details ?? 'N/A'}
Date: ${ch.date_of_challan ?? 'N/A'}
Amount: ₹${ch.amount ?? 'N/A'}
Status: ${ch.challan_status ?? 'N/A'} `).join('\n') ?? 'No challans found';

  const challanInfo = `
📋 Challan Summary:
Total: ${challanSummary.total_challan_number ?? 0}
Paid: ${challanSummary.total_paid_challan ?? 0}
Pending: ${challanSummary.total_pending_challan ?? 0}
${challanDetails}
`;

  // Legal History
  const legal = output.legal_history_details?.details?.[0] ?? {};
  const firs = legal.fir_details?.map((fir, i) => `
⚖️ FIR ${i + 1}:
FIR No: ${fir.fir_number ?? 'N/A'}
Filing Date: ${fir.filing_date ?? 'N/A'}
Police Station: ${fir.police_station ?? 'N/A'}
Petitioner: ${fir.petitioner ?? 'N/A'}
Respondent: ${fir.respondent ?? 'N/A'}
Risk Summary: ${fir.risk_summary ?? 'N/A'} `).join('\n') ?? 'No FIRs found';

  const courtCases = legal.court_case_details?.map((caseInfo, i) => `
🏛️ Court Case ${i + 1}:
Case No: ${caseInfo.cnr_number ?? 'N/A'}
Filing Date: ${caseInfo.filing_date ?? 'N/A'}
Court: ${caseInfo.court_type ?? 'N/A'}
Status: ${caseInfo.case_status ?? 'N/A'}
Petitioner: ${caseInfo.petitoner ?? 'N/A'}
Respondent: ${caseInfo.respondent ?? 'N/A'}
Risk Summary: ${caseInfo.risk_summary ?? 'N/A'} `).join('\n') ?? 'No court cases found';

  const legalHistory = `
📚 Legal History:
${firs}

${courtCases}
`;

  // Risk Insights
  const risk = output.risk_insights_module ?? {};
  const riskInsights = `
🛑 Risk Insights:
Rating: ${risk.risk_rating ?? 'N/A'}
Score: ${risk.risk_score ?? 'N/A'}
Summary: ${risk.risk_summary ?? 'N/A'}
`;

  return `${rcDetails} \n${applicationDetails} \n${blacklistDetails} \n${challanInfo} \n${legalHistory} \n${riskInsights} `;
}

const callPerplexityCreditRating = async ({
  data,
  temperature = 0.3,
  max_tokens = 2000,
}) => {
  try {
    debugger;
    const userMessage = `
Provide the official credit rating details of the following company 
from CRISIL, ICRA, or Fitch. 

Return results ONLY in this exact JSON format without any commentary:

Company Name: ${data.companyName || ""}
CIN Number: ${data.cinNumber || ""}
Company Address: ${data.companyAddress || ""}
Company Type: ${data.companyType || ""}
Directors: ${JSON.stringify(data.directors || [])}
GST Number: ${data.gstNumber || ""}

{
  "summary": "Concise rationale (financial strengths, risks, outlook)",
  "source": "Official rating URL or null"
}

Rules:
- Do not mention unavailability of official ratings. 
- Do not add commentary outside the JSON object.
- Return ONLY the raw JSON object.
    `;

    const response = await axios.post(
      `${config.perplexityDetails.url}chat/completions`,
      {
        model: config.perplexityDetails.model,
        messages: [{ role: "user", content: userMessage }],
        max_tokens,
        temperature,
      },
      {
        headers: {
          Authorization: `Bearer ${config.perplexityDetails.key}`,
          "Content-Type": "application/json",
        },
      }
    );

    let content = response.data?.choices?.[0]?.message?.content || "";

    // Clean unwanted wrapping (markdown, <think>, etc.)
    content = content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    content = content.replace(/^```json|```$/g, "").trim();

    return content;
  } catch (error) {
    console.error(
      "Error calling Perplexity (Credit Rating):",
      error?.response?.data || error.message
    );
    throw new Error("Failed to get credit rating from Perplexity API.");
  }
};


module.exports = {
  refundBalance,
  isDemoOrDummyEmail,
  safeParseJSON,
  getEndpoint,
  getDummyResponse,
  isTestMode,
  getGenderFullName,
  formatDateToYYYYMMDD,
  generateAISummery,
  callPerplexity,
  getSocialData,
  formatVehicleBackgroundCheck,
  callPerplexityCreditRating
};
