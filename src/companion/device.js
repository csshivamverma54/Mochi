// Keep this command boundary aligned with native DeviceActions.supports.
// Model answers never enter this path.
export function isDeviceCommand(input) {
  const command=String(input??'').trim().replace(/[.?!]+$/,'').trim().toLowerCase()
  return ['battery level','battery status','what is my battery level'].includes(command)
    || /^(open|launch) .{1,80}$/.test(command)
}
