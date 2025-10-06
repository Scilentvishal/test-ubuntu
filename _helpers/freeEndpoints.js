const freeEndpoints = [
    // "AADHAR_BASIC",
    // "GEN_AADHAR_OTP",
    "COMPANY_SUITE",
    "COMPANY_NAME_WITH_CIN",
    "COMPANY_DIRECTORS",
    "VEHICLE_CHALLAN",
  ];
  
  function isFreeEndpoint(type) {
    return freeEndpoints.includes(type);
  }
  
  module.exports = {
    isFreeEndpoint,
  };
  