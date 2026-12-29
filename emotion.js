const { EmbedBuilder } = require('discord.js');
const config = require('./config');

const emotionsData = {
  hon: { requiresTag: false, text: ["Moahhh! Hôn phát cho tỉnh người 😘", "Chụt! Đừng có nghiện tao đấy.", "Hôn một cái, yêu đời thêm tí.", "Lại đây tui thơm miếng coi 👉👈"] },
  om: { requiresTag: false, text: ["Lại đây, ôm cái rồi cút đi ngủ.", "Ôm phát cho đỡ báo đời.", "Đứa nào cho phép đáng yêu thế này, ôm chết!", "Ôm thì ôm, đừng có lợi dụng sờ mó."] },
  anui: { requiresTag: false, text: ["Thôi nào, đời đã đấm thì mình né, khóc cái đéo gì.", "Không sao, còn thở là còn gỡ được.", "Ngoan, đứa nào bắt nạt để tao xử lý hộ.", "Buồn thì cứ buồn, nhưng đừng có tự hành hạ bản thân nhé con báo."] },
  khohieu: { requiresTag: false, text: ["Ủa? Mày đang nói tiếng người hay tiếng ngoài hành tinh?", "Não tao vừa hiện thông báo lỗi.", "Hả??? Nói lại câu nữa xem nào, tao chưa load xong.", "Đọc ba lần vẫn đéo hiểu, cứu."] },
  buon: { requiresTag: false, text: ["Đời như cái đầu buồi, buồn đéo chịu được.", "Hôm nay tâm trạng như chó bị bỏ rơi.", "Ai trả lại niềm vui cho tao, tao lỡ đánh rơi rồi.", "Không ai làm gì nhưng tự nhiên thấy đời như cứt."] },
  daukho: { requiresTag: false, text: ["Địt mẹ, đau thế nhờ!", "Tổn thương này chắc phải bảo hiểm mới đền nổi.", "Khóc đi, nước mắt miễn phí mà.", "Đời đéo thương mình thì mình tự thương mình vậy."] },
  met: { requiresTag: false, text: ["Tao hết pin, đừng đứa nào réo tên.", "Não nghỉ việc, cơ thể đình công.", "Mệt như chó chạy deadline.", "Xin phép làm cục đá, ai gọi cũng đéo nghe."] },
  hoanghot: { requiresTag: false, text: ["ĐỤ MÁ CÁI GÌ VẬY???", "Khoan! Tao chưa chuẩn bị tinh thần!", "Ủa alo, ai giải thích hộ tao cái?", "Sốc đến mức muốn thoát server."] },
  quay: { requiresTag: false, text: ["DÉO SAY KHÔNG VỀ!!!", "Nhạc lên! Đứa nào ngồi im tao kick khỏi sàn!", "Quẩy banh nóc, mai tính!", "Hôm nay không vui thì ngày mai vui tiếp, triển!"] },
  mu: { requiresTag: false, text: ["Mù rồi, đứa nào đẹp trai đẹp gái đứng ra đây!", "Chói cái mắt tao, tắt đèn hộ!", "Tao không thấy gì hết, đừng có hỏi.", "Mắt đang bảo trì, miễn tiếp khách."] },
  diec: { requiresTag: false, text: ["HẢ??? MÀY NÓI CÁI LỒN GÌ CƠ?", "Tai tao không phải cái loa phường nhé.", "Nói to lên, tao đang điếc có chọn lọc.", "Hệ thống thính giác đã nghỉ việc, xin đừng làm phiền."] },
  oi: { requiresTag: false, text: ["Ọe... kinh tởm quá...", "Không nuốt trôi nổi.", "Cho xin cái túi nilon 🤢", "Buồn nôn ghê á..."] },
  tat: { requiresTag: true, text: ["BỐP! Tỉnh chưa con báo?", "Tát phát cho khôn ra, chứ tao hết cách rồi.", "Một cái tát gửi gắm ngàn lời muốn chửi.", "Mặt hơi hỗn, tao chỉnh lại tí."] },
  dam: { requiresTag: true, text: ["Ăn đấm không con? Tao đang rảnh tay.", "Binh! Gửi mày một vé về tuổi thơ.", "Một đấm giải quyết ngàn câu chuyện.", "Đấm phát cho bớt ngứa mắt."] },
  xintien: { requiresTag: true, text: ["Đại gia ơi, bố thí cho con ít tiền mua cơm.", "Chuyển khoản đi, đừng để tao phải nhắc lần hai.", "Nghèo đến mức ví tao nghe tiếng gió cũng thấy tủi thân.", "Xin tí tiền lẻ, tao hứa sẽ nhớ ơn… khoảng 5 phút."] },
  sut: { requiresTag: true, text: ["BIẾN! Tao tiễn mày bằng một cú sút.", "Đá phát bay khỏi tầm mắt, đỡ phải ngứa mắt nhau.", "Một cú sút, một tình bạn tan vỡ.", "Cút lẹ, đừng để tao phải lấy đà lần nữa."] },
  nemtien: { requiresTag: true, text: ["Cầm tiền rồi cút, đừng đứng đấy nhìn tao.", "Tiền đây, tiêu cho khôn vào nhé con giời.", "Ném cho mày ít tiền, đừng có cảm động quá.", "Đây là tiền mua sự im lặng, nhận đi rồi bớt báo."] }
};

module.exports = (client) => {
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.content.toLowerCase().startsWith(config.PREFIX || 'x')) return;
    const args = message.content.slice((config.PREFIX || 'x').length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'camxuc') {
      const embed = new EmbedBuilder()
        .setTitle(' Hệ thống Cảm xúc  ')
        .setDescription('Sử dụng cú pháp: `x<lệnh> [@tag] [nội_dung_muốn_nói]`\n*Ví dụ: `xom @nguoi_do` hoặc `xom @nguoi_do cậu ngon quá`*')
        .addFields(
          { name: ' Cảm xúc ', value: '`xhon`, `xom`, `xanui`, `xkhohieu`, `xbuon`, `xdaukho`, `xmet`, `xhoanghot`' },
          { name: ' Hành động ', value: '`xtat+`, `xdam+`, `xxintien+`, `xsut+`, `xnemtien+`' },
          { name: ' Trạng thái ', value: '`xquay`, `xmu`, `xdiec`, `xoi`' }
        ).setColor(0xC7A9C9);
      return message.channel.send({ embeds: [embed] });
    }

    if (emotionsData[command]) {
      const data = emotionsData[command];
      const targetUser = message.mentions.users.first();
      if (data.requiresTag && !targetUser) return message.reply(`❌ Lệnh \`x${command}\` yêu cầu cậu phải tag một người!\n*Form nè: \`x${command} @user [nội dung]\`*`);
      const customContent = (targetUser ? args.filter(arg => !arg.includes(targetUser.id)) : args).join(' ').trim();
      const finalContent = customContent || data.text[Math.floor(Math.random() * data.text.length)];
      const description = targetUser ? `<@${message.author.id}> đã **${command}** <@${targetUser.id}>: *"${finalContent}"*` : `<@${message.author.id}> đang **${command}**: *"${finalContent}"*`;
      return message.channel.send({ embeds: [new EmbedBuilder().setDescription(description).setColor(0xC7A9C9)] });
    }
  });
};
