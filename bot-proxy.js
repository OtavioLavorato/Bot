const mineflayer = require("mineflayer");
const blessed = require("blessed");
const fs = require("fs");

const FILE_CONTAS = "contas.json"; // Armazena contas dos bots localmente
let contas = [];
let bots = {};
let statusContas = {}; // "ON" ou "🔴 OFF"

// ================== JSON Helpers =================
function carregarContasJSON() {
  if (!fs.existsSync(FILE_CONTAS)) return [];
  try {
    return JSON.parse(fs.readFileSync(FILE_CONTAS, "utf8"));
  } catch (err) {
    console.error("Erro ao ler contas.json:", err);
    return [];
  }
}

function salvarContasJSON() {
  fs.writeFileSync(FILE_CONTAS, JSON.stringify(contas, null, 2));
}
// =================================================

// ================== Interface Blessed ==================
const screen = blessed.screen({ smartCSR: true, title: "Controle de Bots" });

const list = blessed.list({
  parent: screen,
  label: " Contas ",
  width: "30%",
  height: "100%",
  left: 0,
  top: 0,
  keys: true,
  mouse: true,
  border: { type: "line" },
  style: { selected: { bg: "blue", fg: "white" }, item: { fg: "white" } },
  items: [],
});

const logBox = blessed.log({
  parent: screen,
  label: " Logs ",
  width: "70%",
  height: "100%",
  left: "30%",
  top: 0,
  border: { type: "line" },
  scrollbar: { ch: " ", track: { bg: "grey" }, style: { inverse: true } },
});

screen.key(["escape", "q", "C-c"], () => process.exit(0));

function log(conta, msg) {
  logBox.log(`[${conta}] ${msg}`);
}

function formatStatus(conta) {
  const status = statusContas[conta.usuario] || "🔴 OFF";
  return `${conta.usuario} - ${status}`;
}

function atualizarLista() {
  list.setItems(contas.map(formatStatus));
  screen.render();
}
// =======================================================

// ================== Bot Mineflayer ==================
function criarBot(usuario, senha) {
  const bot = mineflayer.createBot({
    host: "nerdzone.gg",
    port: 25565,
    username: usuario,
    version: "1.8.9",
  });
  bots[usuario] = bot;

  bot.on("login", async () => {
    statusContas[usuario] = "ON";
    atualizarLista();

    bot.chat(`/login ${senha}`);
    await esperarTicks(bot, 40);

    const hotbarItems = bot.inventory.slots.slice(36, 45);
    const compassIndex = hotbarItems.findIndex(
      (item) => item && item.name.includes("compass")
    );

    if (compassIndex !== -1) {
      bot.setQuickBarSlot(compassIndex);
      await esperarTicks(bot, 20);
      await usarItemSeguro(bot);

      bot.once("windowOpen", async () => {
        try {
          await bot.clickWindow(13, 0, 0);
        } catch (err) {
          log(usuario, `❌ Erro: ${err.message}`);
        }
        await esperarTicks(bot, 60);
        iniciarFarm(bot, usuario);
      });
    } else {
      await iniciarFarm(bot, usuario);
    }
  });

  bot.on("error", (err) => log(usuario, `❌ Erro: ${err.message}`));

  bot.on("end", () => {
    statusContas[usuario] = "🔴 OFF";
    atualizarLista();
    log(usuario, "Desconectado");
    delete bots[usuario];

    setTimeout(() => {
      log(usuario, "Tentando reconectar...");
      criarBot(usuario, senha);
    }, 5000);
  });
}

async function esperarTicks(bot, ticks) {
  return new Promise((resolve) => {
    bot.once("physicsTick", function repetidor() {
      if (--ticks <= 0) resolve();
      else bot.once("physicsTick", repetidor);
    });
  });
}

async function usarItemSeguro(bot, delayTicks = 5) {
  bot.activateItem();
  await esperarTicks(bot, delayTicks);
  bot.deactivateItem();
}

async function iniciarFarm(bot, nomeConta) {
  bot.chat("/pesca");
  await esperarTicks(bot, 100);
  bot.setQuickBarSlot(0);
  await esperarTicks(bot, 20);
  await usarItemSeguro(bot);
  log(nomeConta, "Farm Iniciado!");
}
// =======================================================

// ================== Eventos Interface ==================
list.on("select", (item, index) => {
  const conta = contas[index];
  if (!bots[conta.usuario]) {
    log(conta.usuario, "Conectando...");
    criarBot(conta.usuario, conta.senha);
  } else {
    log(conta.usuario, "Desconectando...");
    bots[conta.usuario].end();
  }
});

screen.key("t", () => {
  Object.values(bots).forEach((bot) => {
    if (!bot || !bot.chat) return;

    const onChat = (username, message) => {
      if (message.startsWith("Você")) {
        console.log(`[${bot.username}] ${message}`);
        bot.removeListener("message", onChat);
      }
    };

    bot.on("message", onChat);
    bot.chat("/peixes");
  });
});
// =======================================================

// ================== Inicialização Automática ==================
(() => {
  contas = carregarContasJSON();
  contas.forEach((c) => (statusContas[c.usuario] = "🔴 OFF"));
  atualizarLista();
  list.focus();
  screen.render();

  // Inicia automaticamente todos os bots
  contas.forEach((c) => {
    log(c.usuario, "Conectando automaticamente...");
    criarBot(c.usuario, c.senha);
  });
})();
