const CopyPlugin = require('copy-webpack-plugin');
const path = require('path');

/**
 *  Returns a base webpack configuration object with settings used by more than
 *  one output file.
 */
function makeBaseConfig() {
  return {
    mode: 'production',
    target: ['web', 'es2020'],
    devtool: 'source-map',
    output: {
      libraryTarget: 'window',
      path: __dirname,
      chunkFormat: 'commonjs'
    },
    module: {
      rules: [
        {
          // Downlevel the source and bundled dependencies to ES2020 syntax.
          test: /\.[cm]?js$/,
          loader: 'esbuild-loader',
          options: {
            target: 'es2020'
          }
        },
        {
          test: /package.json$/,
          use: [
            {
              loader: path.resolve('package-json-loader.js')
            }
          ]
        }
      ]
    }
  };
}

module.exports = [];

// Main FHIRPath file
let config = makeBaseConfig();
config.entry = '../src/fhirpath';
config.output.filename = './fhirpath.min.js';
config.output.library = 'fhirpath'; // global variable for the library
config.plugins = [
  new CopyPlugin({
    patterns: [
      {from: '../LICENSE.md', to: '.'}
    ]
  }),
];
module.exports.push(config);

// FHIR model files
for (let fhirVers of ['dstu2', 'stu3', 'r4', 'r5']) {
  config = makeBaseConfig();
  config.entry = '../fhir-context/'+fhirVers+'/index';
  config.output.filename = './fhirpath.'+fhirVers+'.min.js';
  config.output.library = 'fhirpath_'+fhirVers+'_model';
  module.exports.push(config);
}
