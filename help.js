const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const config = require('./config');

function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}

module.exports = (client) => {
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.content.toLowerCase().startsWith(config.PREFIX || 'x')) return;

    const args = message.content.slice((config.PREFIX || 'x').length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'help') {
      if (!isGAAdmin(message.member)) {
        return message.reply('❌ **Bạn không có quyền sử dụng bảng trợ giúp này!**');
      }

      const authorId = message.author.id;

      const mainEmbed = new EmbedBuilder()
        .setTitle('Bảng trợ giúp lệnh Bot')
        .setDescription('Cậu chọn một mục bên dưới để xem chi tiết nha\n\n')
        .setColor(0xC7A9C9)
        .setFooter({ text: `Yêu cầu bởi ${message.member.displayName}` });

      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`help_menu_${authorId}`)
        .setPlaceholder(' Danh mục ')
        .addOptions([
          {
            label: '1. Quản Trị & Kiểm Moderation',
            description: 'Xóa tin nhắn, mute, ban, unban, chặn từ khóa...',
            value: 'help_mod'
          },
          {
            label: '2. Hệ Thống Giveaway & Hoạt Động (GA / Event)',
            description: 'Tạo, kết thúc, reroll GA và bảng hoạt động xact...',
            value: 'help_ga'
          },
          {
            label: '3. Lối Tắt Role, Gacha & Auto Response',
            description: 'Lưu/cấp role, quay gacha role, phản hồi tự động...',
            value: 'help_role'
          },
          {
            label: '4. Tiện Ích, Voice, AFK & Chatbot AI',
            description: 'Xem Avatar/Banner, treo Voice, AFK, chat với bot...',
            value: 'help_profile'
          },
          {
            label: '5. Thống Kê & Claim GA',
            description: 'Thống kê biến động thành viên, check claim GA...',
            value: 'help_stats'
          },
          {
            label: '6. Hệ Thống Cảm Xúc & Roleplay',
            description: 'Các lệnh cảm xúc và tương tác vui nhộn...',
            value: 'help_emotion'
          },
          {
            label: '7. Mini-Game & Cờ Bạc (Xu)',
            description: 'Xem xu, điểm danh, Kéo Búa Bao, Dò Mìn 3x3, Vòng Quay...',
            value: 'help_gambling'
          }
        ]);

      const row = new ActionRowBuilder().addComponents(selectMenu);

      return message.channel.send({ embeds: [mainEmbed], components: [row] });
    }
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isStringSelectMenu()) return;
    if (!interaction.customId.startsWith('help_menu_')) return;

    try {
      const ownerId = interaction.customId.split('_')[2];

      if (interaction.user.id !== ownerId) {
        return interaction.reply({
          content: '❌ **Bạn không phải người dùng lệnh nên không thể tương tác với menu này!**',
          ephemeral: true
        });
      }

      const selected = interaction.values[0];
      const embed = new EmbedBuilder().setColor(0xC7A9C9);

      if (selected === 'help_mod') {
        embed
          .setTitle('1. Quản Trị & Kiểm Moderation')
          .setDescription(
            '• `xclear <1-500>` (hoặc Reply): Xóa tin nhắn hàng loạt.\n' +
            '• `xmute <@user> <thời_gian> [lý_do]`: Timeout người dùng.\n' +
            '• `xunmute <@user> [lý_do]`: Gỡ timeout người dùng.\n' +
            '• `xban <@user> [lý_do]`: Cấm người dùng khỏi server.\n' +
            '• `xunban <user_id> [lý_do]`: Gỡ ban người dùng theo ID.\n' +
            '• `xcam <từ>` / `xuncam <từ>` / `xlistcam`: Quản lý từ cấm (tự xóa tin & mute 5p).\n\n'
          );
      } else if (selected === 'help_ga') {
        embed
          .setTitle('2. Hệ Thống Giveaway & Hoạt Động')
          .setDescription(
            '• `xga [@Role] <số_người> <thời_gian> <số_lượng> <quà>`: Tạo Giveaway.\n' +
            '• `xend` (Reply tin GA): Kết thúc Giveaway sớm.\n' +
            '• `xfend` (Reply tin GA): Ép kết thúc GA bị kẹt.\n' +
            '• `xgarr` / `xreroll` (Reply tin GA): Chọn lại người trúng giải.\n' +
            '• `xact`: Xem danh sách Event & Giveaway đang hoạt động của server.\n' +
            '• `xactev <nội_dung> <đường_dẫn>`: Thêm Event vào bảng `xact` (Admin).\n' +
            '• `xactga <nội_dung> <đường_dẫn>`: Thêm Giveaway vào bảng `xact` (Admin).\n' +
            '• `xactxoa <nội_dung>`: Xóa Event hoặc Giveaway khỏi bảng `xact` (Admin).\n\n'
          );
      } else if (selected === 'help_role') {
        embed
          .setTitle('3. Lối Tắt Role, Gacha & Auto Response')
          .setDescription(
            '• `xluu <@&role> <từ_khóa>`: Lưu lối tắt role.\n' +
            '• `xadd <@user> <từ_khóa>` / `xxoa <@user> <từ_khóa>`: Cấp / gỡ role nhanh.\n' +
            '• `xlistrole` / `xdelrole <từ_khóa>`: Xem / xóa lối tắt role.\n' +
            '• `xrdrole`: Quay Gacha nhận Royal Role.\n' +
            '• `xres <từ_khóa> _ <nội_dung>`: Thêm Auto Response.\n' +
            '• `xdelres <từ_khóa>` / `xlistres`: Xóa / xem danh sách Auto Response.\n\n'
          );
      } else if (selected === 'help_profile') {
        embed
          .setTitle('4. Tiện Ích, Voice, AFK & Chatbot AI')
          .setDescription(
            '• `xavt` hoặc `xcheck [@user]`: Xem Avatar & Banner (Server / Global).\n' +
            '• `xjoin` / `xjoinv` / `xout`: Gọi bot vào / rời phòng Voice.\n' +
            '• `xafk [lý_do]`: Bật trạng thái AFK.\n' +
            '• `xbot <nội_dung>`: Trò chuyện với Chatbot AI (hoặc reply tin nhắn bot).\n' +
            '• `xbot on` / `xbot off`: Bật / tắt Chatbot ở kênh hiện tại (Admin).\n\n'
          );
      } else if (selected === 'help_stats') {
        embed
          .setTitle('5. Thống Kê & Claim GA')
          .setDescription(
            '• `xstats [1|3|7|30]`: Xem thống kê biến động thành viên.\n' +
            '• `xclaim <@user>`: Quét lịch sử trúng GA trong 24h qua.\n\n'
          );
      } else if (selected === 'help_emotion') {
        embed
          .setTitle('6. Hệ Thống Cảm Xúc')
          .setDescription('• Form : `x<lệnh> [@tag] [nội_dung_muốn_nói]`\n*Ví dụ: `xom @nguoi_do` hoặc `xom @nguoi_do cậu ngon quá`*')
          .addFields(
            { name: ' Cảm xúc ', value: '`xhon`, `xom`, `xanui`, `xkhohieu`, `xbuon`, `xdaukho`, `xmet`, `xhoanghot`' },
            { name: ' Hành động ', value: '`xtat+`, `xdam+`, `xxintien+`, `xsut+`, `xnemtien+`' },
            { name: ' Trạng thái ', value: '`xquay`, `xmu`, `xdiec`, `xoi`' }
          );
      } else if (selected === 'help_gambling') {
        embed
          .setTitle('7. Mini-Game & Cờ Bạc (Xu)')
          .setDescription(
            '• `xcash [@user]`: Xem số dư xu hiện tại.\n' +
            '• `xdaily`: Điểm danh nhận **1,000 xu** mỗi 24 giờ.\n' +
            '• `xbank <@user> <số_xu>`: Chuyển xu (Admin có thể cộng/trừ xu).\n' +
            '• `xbkb <cược> [bo3|bo5]`: Kéo Búa Bao với Bot.\n' +
            '• `xbkb <@user> <cược> [bo3|bo5]`: Thách đấu Kéo Búa Bao với người chơi khác.\n' +
            '• `xmine <cược> [số_bom]`: Dò mìn 3×3 (mặc định 3 bom, tối đa 8 bom).\n' +
            '• `xquay <cược> <màu>`: Vòng quay 4 màu — `xanh` (x2), `vang` (x3), `tim` (x5), `do` (x10).\n\n' +
            '*Mẹo: Có thể gõ `all` thay cho số tiền để cược toàn bộ xu đang có.*'
          );
      }

      await interaction.update({ embeds: [embed] });
    } catch (err) {
      console.error(err);
    }
  });
};
