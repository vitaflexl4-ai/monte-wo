// Preserve the failing exit status while making remote verification errors visible in checks.
process.on('uncaughtException', error => {
  const message = String(error.stack || error).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.error('::error title=Production verification failure::' + message);
  process.exit(1);
});
