import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '.env.local' });

type MongoNode = { host: string; port: number };

const timeout = (milliseconds: number) => new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timeout after ${milliseconds}ms`)), milliseconds));
const safeMessage = (error: unknown) => String((error as { message?: string })?.message || error || 'unknown error').replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, 'mongodb://[redacted]');

async function tcpCheck(node: MongoNode): Promise<void> {
  await Promise.race([new Promise<void>((resolve, reject) => { const socket = net.createConnection({ host: node.host, port: node.port }); socket.once('connect', () => { socket.destroy(); resolve(); }); socket.once('error', (error) => { socket.destroy(); reject(error); }); }), timeout(5000)]);
}

async function tlsCheck(node: MongoNode): Promise<void> {
  await Promise.race([new Promise<void>((resolve, reject) => { const socket = tls.connect({ host: node.host, port: node.port, servername: node.host, rejectUnauthorized: true }); socket.once('secureConnect', () => { socket.end(); resolve(); }); socket.once('error', (error) => { socket.destroy(); reject(error); }); }), timeout(7000)]);
}

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();
  const database = process.env.MONGODB_DATABASE?.trim() || 'GamerFest';
  console.log(`Environment variables: ${uri ? 'OK' : 'FAILED (MONGODB_URI missing)'}`);
  if (!uri) throw new Error('MONGODB_URI is not configured.');

  let parsed: URL;
  try { parsed = new URL(uri); } catch { throw new Error('MONGODB_URI is not a valid URL.'); }
  if (!['mongodb:', 'mongodb+srv:'].includes(parsed.protocol)) throw new Error(`Unsupported MongoDB protocol: ${parsed.protocol}`);
  console.log(`MongoDB URI validation: OK (${parsed.protocol === 'mongodb+srv:' ? 'SRV' : 'direct'})`);

  let nodes: MongoNode[] = [];
  if (parsed.protocol === 'mongodb+srv:') {
    const srvName = `_mongodb._tcp.${parsed.hostname}`;
    try {
      const records = await dns.resolveSrv(srvName);
      nodes = records.map((record) => ({ host: record.name.replace(/\.$/, ''), port: record.port }));
      console.log(`DNS SRV: OK (${nodes.length} node(s))`);
    } catch (error) {
      console.log(`DNS SRV: FAILED (${safeMessage(error)})`);
      console.log('DNS TXT: NOT TESTED');
      throw error;
    }
    try { const records = await dns.resolveTxt(parsed.hostname); console.log(`DNS TXT: OK (${records.length} record group(s))`); } catch (error) { const code = (error as { code?: string })?.code; console.log(`DNS TXT: ${code === 'ENODATA' ? 'NOT_FOUND (optional)' : `FAILED (${safeMessage(error)})`}`); }
  } else {
    nodes = [{ host: parsed.hostname, port: Number(parsed.port || 27017) }];
    console.log('DNS SRV: NOT APPLICABLE');
    console.log('DNS TXT: NOT APPLICABLE');
  }

  let tcpAvailable = true;
  for (const node of nodes) {
    try { await tcpCheck(node); console.log(`TCP ${node.host}:${node.port}: OK`); } catch (error) { tcpAvailable = false; console.log(`TCP ${node.host}:${node.port}: FAILED (${safeMessage(error)})`); }
  }
  console.log(`TCP connectivity: ${tcpAvailable ? 'OK' : 'FAILED'}`);

  if (!tcpAvailable) {
    console.log('TLS connectivity: NOT TESTED');
    console.log('MongoDB authentication: NOT TESTED');
    return;
  }
  let tlsAvailable = true;
  for (const node of nodes) {
    try { await tlsCheck(node); console.log(`TLS ${node.host}:${node.port}: OK`); } catch (error) { tlsAvailable = false; console.log(`TLS ${node.host}:${node.port}: FAILED (${safeMessage(error)})`); }
  }
  console.log(`TLS connectivity: ${tlsAvailable ? 'OK' : 'FAILED'}`);
  if (!tlsAvailable) { console.log('MongoDB authentication: NOT TESTED'); return; }

  try {
    await mongoose.connect(uri, { dbName: database, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
    await mongoose.connection.db?.command({ ping: 1 });
    console.log('MongoDB authentication: OK');
    console.log('MongoDB ping: OK');
  } catch (error) {
    console.log(`MongoDB authentication: FAILED (${safeMessage(error)})`);
    throw error;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

main().catch(() => { process.exitCode = 1; });
