const express = require('express');
const router = express.Router();
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
//const swaggerDocument = YAML.load('../swagger.yaml');

router.use('/',  (req, res) => {
    res.send('About route 🎉 ')
  });

module.exports = router;