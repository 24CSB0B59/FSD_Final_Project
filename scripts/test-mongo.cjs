// const dns = require("dns");
// const fs = require("fs");
// const { MongoClient } = require("mongodb");

// dns.setDefaultResultOrder("ipv4first");

// for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
//   const m = line.match(/^([^#=]+)=(.*)$/);
//   if (m) process.env[m[1].trim()] = m[2].trim();
// }

// const uri = process.env.MONGODB_URI;
// const dbName = process.env.MONGODB_DB;

// async function tryConnect(label, u, opts) {
//   const client = new MongoClient(u, opts);
//   try {
//     await client.connect();
//     await client.db(dbName).command({ ping: 1 });
//     console.log(label, "OK");
//     await client.close();
//     return true;
//   } catch (err) {
//     console.log(label, "FAIL:", err.message.split("\n")[0]);
//     try {
//       await client.close();
//     } catch {
//       /* ignore */
//     }
//     return false;
//   }
// }

// async function main() {
//   const opts = {
//     serverSelectionTimeoutMS: 20000,
//     family: 4,
//     autoSelectFamily: false,
//   };

//   const srvOk = await tryConnect("mongodb+srv", uri, opts);

//   const userPass = uri.match(/mongodb\+srv:\/\/([^@]+)@/)[1];
//   const standard = `mongodb://${userPass}@ac-lolwzh4-shard-00-00.zgyy5ar.mongodb.net:27017,ac-lolwzh4-shard-00-01.zgyy5ar.mongodb.net:27017,ac-lolwzh4-shard-00-02.zgyy5ar.mongodb.net:27017/${dbName}?ssl=true&replicaSet=atlas-21m84w-shard-0&authSource=admin&retryWrites=true&w=majority`;

//   if (!srvOk) {
//     await tryConnect("mongodb standard (no SRV)", standard, opts);
//   }
// }

// main().catch((e) => {
//   console.error(e);
//   process.exit(1);
// });
