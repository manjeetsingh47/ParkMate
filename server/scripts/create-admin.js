import readline from "node:readline";
import process from "node:process";
import mongoose from "mongoose";
import env from "../config/env.js";
import User from "../models/User.js";

readline.emitKeypressEvents(process.stdin);

function prompt(label, hidden = false) {
  process.stdout.write(label);

  return new Promise((resolve, reject) => {
    let value = "";
    const wasRaw = process.stdin.isRaw;

    const cleanup = () => {
      process.stdin.off("keypress", onKeypress);
      process.stdin.setRawMode(wasRaw);
    };

    const onKeypress = (character, key) => {
      if (key?.ctrl && key.name === "c") {
        cleanup();
        process.stdout.write("\n");
        reject(new Error("Admin setup cancelled."));
        return;
      }

      if (key?.name === "return" || key?.name === "enter") {
        cleanup();
        process.stdout.write("\n");
        resolve(value);
        return;
      }

      if (key?.name === "backspace") {
        if (value.length > 0) {
          value = Array.from(value).slice(0, -1).join("");
          process.stdout.write("\b \b");
        }
        return;
      }

      if (character && !key?.ctrl && !key?.meta && character >= " ") {
        value += character;
        process.stdout.write(hidden ? "*" : character);
      }
    };

    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("keypress", onKeypress);
  });
}

async function createAdmin() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || typeof process.stdin.setRawMode !== "function") {
    throw new Error("Run `npm run admin:create` from an interactive terminal.");
  }

  await mongoose.connect(env.MONGODB_URI);

  if (await User.exists({ role: "admin" })) {
    throw new Error("An admin account already exists. No account was changed.");
  }

  console.log(`Target database: ${mongoose.connection.name}`);
  console.log("Create the first ParkMate admin account. Password input is hidden.");

  if ((await prompt("Type CREATE to continue: ")).trim() !== "CREATE") {
    throw new Error("Admin setup cancelled.");
  }

  const fullName = (await prompt("Full name: ")).trim();
  const email = (await prompt("Email: ")).trim().toLowerCase();
  const phone = (await prompt("Phone: ")).trim();

  if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone) {
    throw new Error("Enter a name, valid email address, and phone number.");
  }

  if (await User.exists({ email })) {
    throw new Error("That email is already registered. Use an unused email address.");
  }

  const password = await prompt("Password (minimum 12 characters): ", true);
  const confirmation = await prompt("Confirm password: ", true);
  const passwordBytes = Buffer.byteLength(password, "utf8");

  if (passwordBytes < 12 || passwordBytes > 72) {
    throw new Error("Password must be between 12 and 72 UTF-8 bytes.");
  }

  if (password !== confirmation) {
    throw new Error("Passwords do not match.");
  }

  const user = new User({
    role: "admin",
    fullName,
    email,
    phone,
    passwordHash: await User.hashPassword(password),
    status: "Active",
  });

  await user.save();
  console.log(`Admin account created for ${email}.`);
}

try {
  await createAdmin();
} catch (error) {
  console.error(`Admin setup failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  process.stdin.pause();
  await mongoose.disconnect();
}
