const readline = require('node:readline');
const fs = require('node:fs');
const path = require('node:path');

const lectures = JSON.parse(fs.readFileSync(path.join(__dirname, 'lectures.json'), 'utf8'));

function textResult(id, text, isError) {
  return { jsonrpc: '2.0', id: id, result: { content: [{ type: 'text', text: text }], isError: isError } };
}

let services = null;
async function loadServices() {
  if (!services) {
    services = {
      events: await import('../src/services/eventService.js'),
      tokens: await import('../src/services/mcpTokenService.js'),
    };
  }
  return services;
}

const tools = [
  {
    name: 'find_lecture',
    description: 'Return the title and topics of one course lecture by its number, 1 to 12. Use it when asked what a lecture covers.',
    inputSchema: {
      type: 'object',
      properties: { number: { type: 'integer', description: 'Lecture number, 1 to 12' } },
      required: ['number'],
    },
  },
  {
    name: 'list_files',
    description: 'List the names of all files in the mcp-server folder. Use it when asked which files the server has. Returns one file name per line.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_upcoming_events',
    description: 'Lists the events whose date is in the future, with id, title, date, place and free places. Use it to find an event or answer "what is coming up".',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_event',
    description: 'Returns one event by its id, with its description, limit of places and number of sign-ups. Use it after you know the id, for the details of one event.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'integer', description: 'Event id' } },
      required: ['id'],
    },
  },
  {
    name: 'list_event_sign_ups',
    description: 'Lists the names of the members signed up for one event by its id. Use it only when an organizer asks who is coming.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'integer', description: 'Event id' } },
      required: ['id'],
    },
  },
];

function send(reply) {
  process.stdout.write(JSON.stringify(reply) + '\n');
}

async function handle(msg) {
  if (msg.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id: msg.id,
      result: {
        protocolVersion: msg.params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'lectures', version: '0.1.0' },
      },
    };
  }
  if (msg.method === 'notifications/initialized') {
    return null; // a notification: it has no id and gets no reply
  }
  if (msg.method === 'tools/list') {
    return { jsonrpc: '2.0', id: msg.id, result: { tools: tools } };
  }
  if (msg.method === 'tools/call') {
    const name = msg.params.name;
    const args = msg.params.arguments || {};
    if (name === 'find_lecture') {
      const lecture = lectures.find((l) => l.number === args.number);
      if (!lecture) {
        return textResult(msg.id, 'There is no lecture ' + args.number + '. The course has lectures 1 to 12.', true);
      }
      return textResult(msg.id, 'Lecture ' + lecture.number + ': ' + lecture.title + '. Topics: ' + lecture.topics, false);
    }
    if (name === 'list_files') {
        const files = fs.readdirSync(__dirname);
        return textResult(msg.id, files.join('\n'), false);
    }
    if (name === 'list_upcoming_events' || name === 'get_event' || name === 'list_event_sign_ups') {
      try {
        const s = await loadServices();
        const user = await s.tokens.findUserByMcpToken(process.env.MCP_TOKEN);
        if (!user) {
          return textResult(msg.id, 'Not signed in: set MCP_TOKEN to a token made with npm run mcp:token', true);
        }
        if (name === 'list_upcoming_events') {
          const events = await s.events.getUpcomingEvents(user.id);
          if (!events || events.length === 0) {
            return textResult(msg.id, 'No upcoming events', false);
          }
          const text = events.map(e => {
            return `${e.id}: ${e.title}, ${new Date(e.date).toISOString()}, ${e.place}, ${e.freePlaces} free places`;
          }).join('\n');
          return textResult(msg.id, text, false);
        }
        if (name === 'get_event') {
          const { event } = await s.events.getEvent(user.id, args.id);
          const text = `${event.title}, ${new Date(event.event_date).toISOString()}, ${event.place}, ${event.description}, ${event.signUpCount} of ${event.capacity} places taken`;
          return textResult(msg.id, text, false);
        }
        if (name === 'list_event_sign_ups') {
          const signUps = await s.events.listSignUpsForEvent(user.id, args.id);
          if (!signUps || signUps.length === 0) {
            return textResult(msg.id, 'Nobody has signed up yet', false);
          }
          const text = signUps.map(item => item.name).join('\n');
          return textResult(msg.id, text, false);
        }
      } catch (err) {
        if (['EventNotFound', 'NotClubOrganizer', 'InvalidEventInput'].includes(err.name)) {
          return textResult(msg.id, err.message, true);
        } else {
          console.error('Tool failed: ' + err.name);
          return textResult(msg.id, 'Something went wrong, please try again', true);
        }
      }
    }
    return { jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: 'Unknown tool: ' + name } };
  }
  if (msg.id !== undefined) {
    return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Unknown method: ' + msg.method } };
  }
  return null;
}

const lines = readline.createInterface({ input: process.stdin });
const pending = new Set();

lines.on('line', (line) => {
  console.error('got: ' + line);
  const promise = (async () => {
    try {
      const reply = await handle(JSON.parse(line));
      if (reply) send(reply);
    } catch (err) {
      console.error('Error handling message:', err);
    }
  })();
  pending.add(promise);
  promise.finally(() => pending.delete(promise));
});

lines.on('close', async () => {
  await Promise.allSettled([...pending]);
  process.exit(0);
});
