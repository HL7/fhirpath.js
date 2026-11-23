module.exports = {
  entry: './public/app.js',
  output: {
    path: __dirname + '/build',
    filename: 'app.js',
    chunkFormat: 'commonjs'
  },
  devServer: {
    static: './build',
    allowedHosts: 'all'
  },
  target: ['web', 'es2020'],
  devtool: 'source-map',
  module: {
    rules: [
      {
        test: /\.css$/,
        use: [
          'style-loader',
          'css-loader'
        ]
      },
      {
        test: /\.html$/,
        use: [
          {
            loader: 'file-loader',
            options: {
              name: 'index.html'
            },
          },
        ]
      },
      {
        test: /\.yaml$/,
        use: [
          { loader: 'json-loader' },
          { loader: 'yaml-loader', options: { asJSON: true } }
        ]
      }

    ]
  }
}
