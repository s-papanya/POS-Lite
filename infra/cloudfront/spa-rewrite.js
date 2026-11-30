// CloudFront Function (viewer request) for the static site behavior.
// App routes such as /history or /reports have no file extension: serve the single-page app.
// Files (/assets/index-abc.js, /favicon.svg) pass through unchanged. /api/* never reaches here.
function handler(event) {
  var request = event.request;
  var lastSegment = request.uri.split('/').pop();
  if (lastSegment.indexOf('.') === -1) {
    request.uri = '/index.html';
  }
  return request;
}
