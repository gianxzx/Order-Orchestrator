import { 
  Client, 
  GatewayIntentBits, 
  EmbedBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  TextChannel, 
  PermissionsBitField,
  ChannelType,
  CategoryChannel,
  Interaction,
  Message,
  REST,
  Routes as DiscordRoutes,
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  Partials
} from "discord.js";
import { storage } from "./storage";
import { type WebhookPayload } from "@shared/schema";

// --- Configuration ---
// These should be in environment variables
const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

// Channel/Role IDs from spec
const CONFIG = {
  WEBHOOK_CHANNEL_ID: process.env.WEBHOOK_ID || "1461710247969292316", // "ID of the designated webhook channel" -> Orders channel
  CHEF_ROLE_IDS: ["1461710247193219190", "1461710247193219188"],
  ADMIN_ROLE_ID: "1461710247193219187",
  ORDER_CATEGORY_ID: process.env.ORDER_CATEGORY_ID || "1462273119497486541",
  DISCOUNT_CHANNEL_ID: process.env.DISCOUNT_CHANNEL_ID || "1464294651774111858"
};

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

// --- Helpers ---

// Generate a unique order ID
function generateOrderId(): string {
  return `ORD-${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
}

// Find member by username (fuzzy match or exact)
async function findMemberByUsername(guildId: string, username: string) {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return null;
  
  try {
    // Clean username (remove @, etc)
    const cleanName = username.replace(/^@/, '');
    const results = await guild.members.search({ query: cleanName, limit: 1 });
    return results.first();
  } catch (e) {
    console.error("Error searching member:", e);
    return null;
  }
}

// --- Slash Commands Definitions ---
const commands = [
  new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Show top customers and chefs'),
  
  new SlashCommandBuilder()
    .setName('adjust-points')
    .setDescription('Adjust points for a user (Admin only)')
    .addUserOption(option => option.setName('user').setDescription('The user').setRequired(true))
    .addStringOption(option => option.setName('type').setDescription('Role type').setRequired(true).addChoices(
      { name: 'Customer', value: 'customer' },
      { name: 'Chef', value: 'chef' }
    ))
    .addIntegerOption(option => option.setName('points').setDescription('New point value').setRequired(true)),

  new SlashCommandBuilder()
    .setName('lbreset')
    .setDescription('Reset all leaderboards (Admin only)'),

  new SlashCommandBuilder()
    .setName('discount')
    .setDescription('Apply a discount to an order')
    .addStringOption(option => option.setName('order_id').setDescription('Order ID').setRequired(true))
    .addNumberOption(option => option.setName('amount').setDescription('Discount amount').setRequired(true))
    .addStringOption(option => option.setName('customer').setDescription('Customer username').setRequired(true))
    .addStringOption(option => option.setName('reason').setDescription('Reason for discount').setRequired(true))
].map(c => c.toJSON());


// --- Event Handlers ---

client.once('ready', async () => {
  console.log(`Logged in as ${client.user?.tag}!`);
  
  // Register commands
  if (TOKEN && CLIENT_ID) {
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
      console.log('Started refreshing application (/) commands.');
      if (GUILD_ID) {
        console.log(`Registering guild commands to: ${GUILD_ID}`);
        await rest.put(DiscordRoutes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
      } else {
        console.log('Registering global commands.');
        await rest.put(DiscordRoutes.applicationCommands(CLIENT_ID), { body: commands });
      }
      console.log('Successfully reloaded application (/) commands.');
    } catch (error) {
      console.error('Error refreshing commands:', error);
    }
  } else {
    console.warn('Missing CLIENT_ID or TOKEN for command registration.');
  }
});

client.on('interactionCreate', async (interaction: Interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleSlashCommand(interaction);
    } else if (interaction.isButton()) {
      await handleButton(interaction);
    }
  } catch (e) {
    console.error("Interaction error:", e);
    if (interaction.isRepliable() && !interaction.replied) {
      await interaction.reply({ content: "An error occurred.", ephemeral: true });
    }
  }
});

client.on('messageCreate', async (message: Message) => {
  // 1. Webhook Monitoring (The "Listen and Delete" flow)
  if (message.channelId === CONFIG.WEBHOOK_CHANNEL_ID && !message.author.bot) {
      // NOTE: Webhooks ARE bots, so !message.author.bot might filter them out.
      // However, usually we want to filter out OUR bot.
      // A Discord Webhook message has message.webhookId.
  }
  
  // Better check: Is it in the webhook channel? And IS it a webhook (or a user acting as one)?
  if (message.channelId === CONFIG.WEBHOOK_CHANNEL_ID) {
      if (message.author.id === client.user?.id) return; // Ignore self
      
      // If it's a webhook message OR a user message we want to parse
      // The prompt says "Website sends a webhook... Bot monitors... deletes".
      // We'll attempt to parse ANY message in this channel that looks like an order.
      
      const content = message.content;
      
      // Heuristic Parsing
      // Expected format? "Discord User: X, Total Bill: Y, Discount %: Z"
      // We'll look for keywords.
      
      const userMatch = content.match(/(?:Discord User|User):\s*([^\n,]+)/i);
      const totalMatch = content.match(/(?:Total Bill|Total):\s*([0-9.]+)/i);
      const discountMatch = content.match(/(?:Discount %|Discount):\s*([0-9.]+)/i);
      
      if (userMatch && totalMatch) {
          const discordUser = userMatch[1].trim();
          const totalBill = parseFloat(totalMatch[1]);
          const discountPercent = discountMatch ? parseFloat(discountMatch[1]) : 0;
          
          // Process
          await handleNewOrder({
              discordUser,
              totalBill,
              discountPercent,
              items: content, // Use full content as details/items
              instructions: "Parsed from webhook"
          });
          
          // Delete original
          try {
              await message.delete();
          } catch (e) {
              console.error("Failed to delete webhook message:", e);
          }
      }
      return;
  }
  
  if (message.author.bot) return;
  
  // 2. Order completion: ",close"
  if (message.content.trim() === ',close') {
    // Check if channel is an order channel
    const order = await storage.getOrderByChannelId(message.channelId);
    if (!order) return; // Not an order channel or order not found
    
    // Check permission: claiming chef or admin
    // We need to fetch the member to check roles
    const member = message.member;
    if (!member) return;
    
    const isAdmin = member.roles.cache.has(CONFIG.ADMIN_ROLE_ID);
    const isClaimingChef = order.chefDiscordId === member.id;
    
    if (!isAdmin && !isClaimingChef) {
      await message.reply("You do not have permission to close this order.");
      return;
    }
    
    await closeOrder(message.channel as TextChannel, order);
  }
});

// --- Logic Implementation ---

async function handleSlashCommand(interaction: ChatInputCommandInteraction) {
  const { commandName } = interaction;
  
  if (commandName === 'leaderboard') {
    const topChefs = await storage.getTopChefs(5);
    const topCustomers = await storage.getTopCustomers(5);
    
    const embed = new EmbedBuilder()
      .setTitle('🏆 Leaderboard')
      .setColor('#FFD700')
      .addFields(
        { name: 'Top Chefs', value: topChefs.map((u, i) => `${i+1}. ${u.username}: ${u.pointsChef}`).join('\n') || 'None' },
        { name: 'Top Customers', value: topCustomers.map((u, i) => `${i+1}. ${u.username}: ${u.pointsCustomer}`).join('\n') || 'None' }
      );
      
    await interaction.reply({ embeds: [embed] });
  } 
  else if (commandName === 'adjust-points') {
    // Admin check
    if (!interaction.member || !(interaction.member.roles as any).cache.has(CONFIG.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: "Admin only.", ephemeral: true });
    }
    
    const targetUser = interaction.options.getUser('user', true);
    const type = interaction.options.getString('type', true) as 'chef' | 'customer';
    const points = interaction.options.getInteger('points', true);
    
    // Ensure user exists in DB
    let user = await storage.getUserByDiscordId(targetUser.id);
    if (!user) {
      user = await storage.createUser({
        discordId: targetUser.id,
        username: targetUser.username,
        pointsChef: 0,
        pointsCustomer: 0
      });
    }
    
    await storage.updateUserPoints(targetUser.id, type, points);
    await interaction.reply({ content: `Updated ${targetUser.username}'s ${type} points to ${points}.` });
  }
  else if (commandName === 'lbreset') {
    if (!interaction.member || !(interaction.member.roles as any).cache.has(CONFIG.ADMIN_ROLE_ID)) {
      return interaction.reply({ content: "Admin only.", ephemeral: true });
    }
    await storage.resetLeaderboard();
    await interaction.reply({ content: "Leaderboards have been reset." });
  }
  else if (commandName === 'discount') {
    // Check if chef/helper (Assume chefs can do this)
    const hasChefRole = CONFIG.CHEF_ROLE_IDS.some(id => (interaction.member?.roles as any).cache.has(id));
    if (!hasChefRole) {
      return interaction.reply({ content: "Chefs only.", ephemeral: true });
    }
    
    const orderId = interaction.options.getString('order_id', true);
    const amount = interaction.options.getNumber('amount', true);
    const customerName = interaction.options.getString('customer', true);
    const reason = interaction.options.getString('reason', true);
    
    const order = await storage.getOrder(orderId);
    if (!order) {
      return interaction.reply({ content: "Order not found.", ephemeral: true });
    }
    
    const originalTotal = parseFloat(order.finalBill as string); 
    const newTotal = Math.max(0, originalTotal - amount);
    
    // Update order
    await storage.updateOrder(order.id, { finalBill: newTotal.toFixed(2) });
    
    // Create discount record
    await storage.createDiscount({
      orderId,
      amount: amount.toFixed(2),
      customerUsername: customerName,
      chefUsername: interaction.user.username,
      description: reason
    });
    
    // Post embed in discount channel
    const discountChannel = client.channels.cache.get(CONFIG.DISCOUNT_CHANNEL_ID) as TextChannel;
    if (discountChannel) {
      const embed = new EmbedBuilder()
        .setTitle('🧾 Discount Applied')
        .setColor('#00FF00')
        .addFields(
          { name: 'Order ID', value: orderId, inline: true },
          { name: 'Customer', value: customerName, inline: true },
          { name: 'Original Total', value: `$${originalTotal.toFixed(2)}`, inline: true },
          { name: 'Discount Amount', value: `$${amount.toFixed(2)}`, inline: true },
          { name: 'New Total', value: `$${newTotal.toFixed(2)}`, inline: true },
          { name: 'Reason', value: reason }
        )
        .setFooter({ text: `Applied by ${interaction.user.username}` });
        
      // Ping customer
      let content = "";
      if (order.discordUserId) {
        content = `<@${order.discordUserId}> Your order has been discounted!`;
      }
      
      await discountChannel.send({ content, embeds: [embed] });
    }
    
    await interaction.reply({ content: "Discount applied.", ephemeral: true });
  }
}

async function handleButton(interaction: any) {
  const customId = interaction.customId;
  const [action, orderIdStr] = customId.split(':');
  
  if (action === 'claim') {
    const order = await storage.getOrder(orderIdStr);
    if (!order || order.status !== 'open') {
      return interaction.reply({ content: "Order already claimed or invalid.", ephemeral: true });
    }
    
    await claimOrder(interaction, order);
  } else if (action === 'decline') {
    // Delete the message as requested
    if (interaction.message) {
      try {
        await interaction.message.delete();
      } catch (e) {
        console.error("Failed to delete declined message:", e);
      }
      await interaction.reply({ content: "Order embed removed from channel.", ephemeral: true });
    }
  }
}

async function claimOrder(interaction: any, order: Order) {
  const member = interaction.member;
  
  // Create private channel
  const guild = interaction.guild;
  if (!guild) return;
  
  // 1. Delete embed from main channel
  if (interaction.message) {
    try {
        await interaction.message.delete();
    } catch(e) { console.error("Error deleting claim message", e); }
  }
  
  // 2. Create ticket channel
  const ticketName = `order-${order.orderId.toLowerCase()}`;
  let channel;
  try {
      channel = await guild.channels.create({
        name: ticketName,
        type: ChannelType.GuildText,
        parent: CONFIG.ORDER_CATEGORY_ID,
        permissionOverwrites: [
          {
            id: guild.id, // @everyone
            deny: [PermissionsBitField.Flags.ViewChannel],
          },
          {
            id: member.id, // Chef
            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
          },
        ],
      });
  } catch (e) {
      console.error("Failed to create channel:", e);
      return interaction.reply({ content: "Failed to create ticket channel. Check bot permissions.", ephemeral: true });
  }
  
  // 3. Update DB
  await storage.updateOrder(order.id, {
    status: 'claimed',
    chefUsername: member.user.username,
    chefDiscordId: member.id,
    channelId: channel.id
  });
  
  // 4. Sync permissions for customer
  let customerMention = order.customerUsername;
  if (order.discordUserId) {
    try {
      await channel.permissionOverwrites.create(order.discordUserId, {
        ViewChannel: true,
        SendMessages: true
      });
      customerMention = `<@${order.discordUserId}>`;
    } catch (e) {
      console.error("Could not add customer to channel:", e);
    }
  }
  
  // 5. Post details in private channel
  const embed = new EmbedBuilder()
    .setTitle(`Order ${order.orderId}`)
    .addFields(
      { name: 'Items/Details', value: order.details || 'N/A' },
      { name: 'Chef', value: `<@${member.id}>` },
      { name: 'Customer', value: customerMention }
    );
    
  await channel.send({ 
    content: `${customerMention} Your order has been claimed by <@${member.id}>!`, 
    embeds: [embed] 
  });
  
  // Confirm to user (ephemeral)
  try {
    await interaction.followUp({ content: `Claimed! Ticket created: ${channel}`, ephemeral: true });
  } catch (e) {
    // If reply failed or took too long, try generic send
    // interaction.reply might have been used in error handler, so use followUp
  }
}

async function closeOrder(channel: TextChannel, order: Order) {
  // 1. Award points
  if (order.chefDiscordId) {
    let chef = await storage.getUserByDiscordId(order.chefDiscordId);
    if (!chef) {
      chef = await storage.createUser({
        discordId: order.chefDiscordId,
        username: order.chefUsername || "Unknown Chef",
        pointsChef: 0,
        pointsCustomer: 0
      });
    }
    await storage.incrementUserPoints(order.chefDiscordId, 'chef', 1);
  }
  
  if (order.discordUserId) {
    let customer = await storage.getUserByDiscordId(order.discordUserId);
    if (!customer) {
      customer = await storage.createUser({
        discordId: order.discordUserId,
        username: order.customerUsername,
        pointsChef: 0,
        pointsCustomer: 0
      });
    }
    await storage.incrementUserPoints(order.discordUserId, 'customer', 1);
  }
  
  // 2. Mark completed
  await storage.updateOrder(order.id, {
    status: 'completed',
    completedAt: new Date()
  });
  
  // 3. Final Embed
  const embed = new EmbedBuilder()
    .setTitle('✅ Order Completed')
    .setDescription('Thank you for your order!')
    .addFields(
      { name: 'Chef', value: order.chefUsername || 'Unknown' },
      { name: 'Points Awarded', value: '1 point to both chef and customer.' }
    )
    .setColor('#00FF00');
    
  await channel.send({ embeds: [embed] });
  
  // 4. Delete channel after delay
  setTimeout(() => {
    channel.delete().catch(console.error);
  }, 10000); // 10 seconds delay
}


// --- Exports ---

export async function startBot() {
  if (!TOKEN) {
    console.warn("No DISCORD_TOKEN provided, bot will not start.");
    return;
  }
  try {
    await client.login(TOKEN);
  } catch (e) {
    console.error("Failed to login to Discord:", e);
  }
}

export async function handleNewOrder(payload: WebhookPayload) {
  if (!client.isReady()) {
    console.warn("Bot not ready, cannot handle order.");
    return null;
  }
  
  const guild = client.guilds.cache.get(GUILD_ID || "");
  if (!guild) {
    console.warn("Guild not found.");
    return null;
  }
  
  // 1. Parse Data
  const orderId = generateOrderId();
  const originalBill = typeof payload.totalBill === 'string' ? parseFloat(payload.totalBill) : payload.totalBill;
  const discountPercent = typeof payload.discountPercent === 'string' ? parseFloat(payload.discountPercent) : payload.discountPercent || 0;
  
  // Calculate final
  const discountAmount = originalBill * (discountPercent / 100);
  const finalBill = originalBill - discountAmount;
  
  // 2. Find Member
  let member = null;
  if (payload.discordUser) {
    // Clean name
    const cleanName = payload.discordUser.replace(/^@/, '');
    
    member = guild.members.cache.find(m => 
      m.user.username === cleanName || 
      m.user.globalName === cleanName ||
      `${m.user.username}#${m.user.discriminator}` === cleanName
    );
    
    if (!member) {
       const found = await findMemberByUsername(guild.id, payload.discordUser);
       if (found) member = found;
    }
  }
  
  const discordUserId = member ? member.id : null;
  
  // 3. Create Order in DB
  const order = await storage.createOrder({
    orderId,
    customerUsername: payload.discordUser,
    discordUserId,
    originalBill: originalBill.toFixed(2),
    discountPercent: discountPercent.toFixed(2),
    finalBill: finalBill.toFixed(2),
    status: 'open',
    details: `${payload.items || 'Details in Webhook'}`,
    // If webhook parsing (items) passed full content, use it.
  });
  
  // 4. Post Embed
  const channel = client.channels.cache.get(CONFIG.WEBHOOK_CHANNEL_ID) as TextChannel;
  if (!channel) {
    console.error("Webhook channel not found:", CONFIG.WEBHOOK_CHANNEL_ID);
    return null;
  }
  
  const embed = new EmbedBuilder()
    .setTitle(`New Order: ${orderId}`)
    .setColor('#0099ff')
    .addFields(
      { name: 'Customer', value: payload.discordUser || 'Unknown', inline: true },
      { name: 'Bill', value: `$${finalBill.toFixed(2)} ${discountPercent > 0 ? `(${discountPercent}% off)` : ''}`, inline: true },
      { name: 'Details', value: (payload.items && payload.items.length > 1000) ? payload.items.substring(0, 1000) + '...' : (payload.items || 'None') }
    )
    .setTimestamp();
    
  const row = new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`claim:${orderId}`)
        .setLabel('Claim')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`decline:${orderId}`)
        .setLabel('Decline')
        .setStyle(ButtonStyle.Danger)
    );
    
  // Ping Chefs
  const pings = CONFIG.CHEF_ROLE_IDS.map(id => `<@&${id}>`).join(' ');
  
  const message = await channel.send({
    content: `${pings} New order available!`,
    embeds: [embed],
    components: [row]
  });
  
  // Update order with message ID
  await storage.updateOrder(order.id, { embedMessageId: message.id });
  
  return orderId;
}
