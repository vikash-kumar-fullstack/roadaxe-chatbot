const ivrFlow = require("../ivr/flow");

/*
This function returns TwiML-compatible XML
Can be adapted to Exotel / Knowlarity easily
*/
function generateIVRResponse(digit) {
  if (!digit) {
    return `
<Response>
  <Gather numDigits="1" timeout="5">
    <Say>${ivrFlow.welcome}</Say>
  </Gather>
</Response>
`;
  }

  if (digit === "1") {
    return `
<Response>
  <Say>${ivrFlow.pricing}</Say>
</Response>
`;
  }

  if (digit === "2") {
    return `
<Response>
  <Say>${ivrFlow.services}</Say>
</Response>
`;
  }

  if (digit === "3") {
    return `
<Response>
  <Say>${ivrFlow.executive}</Say>
  <Dial>${process.env.EXECUTIVE_NUMBER}</Dial>
</Response>
`;
  }

  return `
<Response>
  <Say>Invalid option. Please try again.</Say>
</Response>
`;
}

module.exports = generateIVRResponse;
