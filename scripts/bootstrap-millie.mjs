/**
 * Bootstrap Tokyo Dome venue + Millie/kratos edge board on Effisend OS.
 * Run: Get-Content scripts/bootstrap-millie.mjs | npx base44 exec --privileged
 * Prints device_id + one-time token to stdout (capture for the board bridge).
 */
const venues = await base44.entities.Venue.list("-created_date", 20);
let venue = venues.find((v) => /tokyo dome/i.test(v.name || ""));
if (!venue) {
  venue = await base44.entities.Venue.create({
    name: "Tokyo Dome City",
    city: "Tokyo",
    country: "Japan",
    timezone: "Asia/Tokyo",
    status: "pilot",
    notes: "Effisend beachhead venue · Physical AI ops desk",
  });
}

const pair = await base44.functions.invoke("pair-device", {
  name: "Millie / Kratos (Jetson)",
  kind: "edge_board",
  venue_id: venue.id,
  serial: "JetsonNano42A9BE61",
  agent_did: "tetsu:board:JetsonNano42A9BE61",
});

const data = pair?.data || pair;
if (!data?.ok) {
  throw new Error(JSON.stringify(data || pair));
}

await base44.entities.InventoryItem.create({
  device_id: data.device.id,
  venue_id: venue.id,
  sku: "EDGE-GPU",
  label: "Edge AI capacity (Jetson)",
  quantity: 1,
  threshold: 0,
  unit: "board",
});

await base44.functions.invoke("propose-action", {
  device_id: data.device.id,
  venue_id: venue.id,
  proposed_by: "system",
  action_type: "remote",
  title: "Enable Effisend OS heartbeat bridge on Millie",
  evidence:
    "board=JetsonNano42A9BE61\nhost=kratos\nservice=TetsuNode Starknet API :8000\naction=install user systemd timer effisend-os-heartbeat.service\n\nApprove to acknowledge the board is the live edge node for this desk.",
});

console.log(
  JSON.stringify(
    {
      venue_id: venue.id,
      device_id: data.device.id,
      token: data.token,
      app_id: "6b178351d4f89ae6165b69af",
      heartbeat_url:
        "https://base44.app/api/apps/6b178351d4f89ae6165b69af/functions/device-heartbeat",
    },
    null,
    2
  )
);
