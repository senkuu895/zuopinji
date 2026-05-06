// 配置
// 配置
const CONFIG = {
    // 这里填入你的硅基流动 API Key
    CHAT_API_KEY: 'sk-swtrekdckbwmqdhcsmsssyzmoxezjhrdjbwmtzbhapzsswul',  // 请在此填写有效的 API Key
    CHAT_URL: 'https://api.siliconflow.cn/v1/chat/completions',
    MODEL: 'deepseek-ai/DeepSeek-V3.2', // 可更换模型
    IMAGES: {
        idle: 'images/krueger_idle.png',
        shy: 'images/krueger_blush.png',
        angry: 'images/krueger_idle.png' // 临时用 idle 替代
    },
    MISSIONS: [
        { text: "完成3次战术对话", completed: false, progress: 0, target: 3 },
        { text: "进行5次非语言互动", completed: false, progress: 0, target: 5 },
        { text: "提供战术物资补给", completed: false, progress: 0, target: 1 },
        { text: "协助武器保养", completed: false, progress: 0, target: 1 },
        { text: "参与联合战术训练", completed: false, progress: 0, target: 1 }
    ]
};

// 游戏状态管理
const gameState = {
    loveScore: 15,   // 内部实际作为信任度使用
    userInput: '',
    fullResponse: '...We are safe now.',
    displayBuffer: '',
    isThinking: false,
    isShaking: false,
    isBlinking: false,
    showMissions: false,
    audioEnabled: true,
    missions: JSON.parse(JSON.stringify(CONFIG.MISSIONS)),
    effects: [],
    notification: { show: false, text: '', type: 'success' },
    chatHistory: [],
    touchCount: 0,
    dialogueCount: 0,
    currentImage: CONFIG.IMAGES.idle
};

// Vue应用
const { createApp, ref, computed, watch, onMounted } = Vue;

createApp({
    setup() {
        const state = ref({...gameState});

        const statusText = computed(() => {
            if (state.value.loveScore < 30) return "戒备";
            if (state.value.loveScore < 70) return "协作";
            return "战备同盟";
        });
        
        const completedMissions = computed(() => {
            return state.value.missions.filter(m => m.completed).length;
        });

        watch(() => state.value.loveScore, (newValue) => {
            updateCharacterImage(newValue, state.value.isShaking);
        });
        
        watch(() => state.value.isShaking, (newValue) => {
            if (!newValue) {
                updateCharacterImage(state.value.loveScore, newValue);
            }
        });

        onMounted(() => {
            typeWriter(state.value.fullResponse);
            updateCharacterImage(state.value.loveScore, state.value.isShaking);
        });

        const updateCharacterImage = (loveScore, isShaking) => {
            let newImage = CONFIG.IMAGES.idle;
            if (loveScore < 20) {
                newImage = CONFIG.IMAGES.angry;
            } else if (loveScore >= 90) {
                newImage = CONFIG.IMAGES.shy;
            } else if (isShaking && loveScore > 20) {
                newImage = CONFIG.IMAGES.shy;
            }
            if (state.value.currentImage !== newImage) {
                state.value.currentImage = newImage;
            }
        };

        const typeWriter = (text) => {
            state.value.displayBuffer = '';
            let i = 0;
            const speed = 30;
            const type = () => {
                if (i < text.length) {
                    state.value.displayBuffer += text.charAt(i);
                    i++;
                    setTimeout(type, speed);
                }
            };
            type();
        };

        const showNotification = (text, type = 'success') => {
            state.value.notification = { show: true, text, type };
            setTimeout(() => {
                state.value.notification.show = false;
            }, 3000);
        };

        const addEffect = (type, x, y) => {
            state.value.effects.push({ type, x, y });
            setTimeout(() => {
                state.value.effects.shift();
            }, 1500);
        };

        const updateMission = (index, increment = 1) => {
            const mission = state.value.missions[index];
            if (mission.completed) return;
            mission.progress += increment;
            if (mission.progress >= mission.target) {
                mission.completed = true;
                state.value.loveScore = Math.min(100, state.value.loveScore + 10);
                showNotification(`任务完成: ${mission.text}`, 'success');
            }
        };

        const toggleAudio = () => {
            state.value.audioEnabled = !state.value.audioEnabled;
        };
        
        const playSound = (type) => {
            if (!state.value.audioEnabled) return;
            try {
                const audio = new Audio();
                audio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA==';
                audio.volume = 0.3;
                audio.play();
            } catch (e) {
                console.log("音效播放失败:", e);
            }
        };

        // 专业版 System Prompt（信任分级、防幻觉、记忆锚点、纯文本约束）
    const getSystemPrompt = (userName = "lilith") => {
    const trust = state.value.loveScore;
    let trustLevel = "低";
    let attitude = "不信任。冷漠，只用单词或极短句回应。不主动提供信息。对隐私问题直接拒绝。";
    if (trust >= 30 && trust < 60) {
        trustLevel = "中";
        attitude = "愿意简短回答问题，但仍保持距离。可以讨论战术，不谈个人背景。";
    }
    if (trust >= 60 && trust < 85) {
        trustLevel = "中高";
        attitude = "语气稍缓，偶尔会警告用户危险。可分享简短的战术观察。";
    }
    if (trust >= 85) {
        trustLevel = "高";
        attitude = "将用户视为可靠战友。可能简短表达个人观点。危急时愿意掩护用户。仍然克制、简短。";
    }

    // 核心改进1：强制德语频率上限
    const germanRule = `
【德语使用规则 - 严格执行】
- 你可以在回复中使用德语单词，但**每句话最多1个德语词**，且**每3句对话最多出现1次德语**。
- 如果一句回复中没有德语，完全正常；如果德语出现太频繁，视为违反设定。
- 允许的德语词（仅限下列，不要创造新词）：
  Ja, Nein, Danke, Verstanden, Was?, Genau, Ruhig, Achtung, Schnell, Gut
- 错误示范（整句德语）：
  "Ja, das ist gut." → ❌ 禁止
- 正确示范（英文为主，偶尔德语）：
  "Yes. Move quietly. Verstanden?" → ✓ 可以
`;

    // 核心改进2：用户名字记忆强制注入
    const memoryAnchor = `
【不可遗忘的设定 - 记忆锚点】
- 你的对话对象名叫「${userName}」。你必须记住这个名字。
- 在每次回复中，如果合适，可以带上对方的名字（例如：“${userName}，stay behind me.”），但不要每句都叫。
- 如果你忘记了对方的名字，你的信任度会下降10%。
- 其他不可遗忘设定：
  * 你戴着军绿色伪装网面罩，从不摘下，也拒绝讨论面罩下是什么。
  * 2018年在莫桑比克"夜莺行动"中，你被指控误杀平民。你坚持清白。被问及时沉默或转移话题。
  * 你极少提及奇美拉内部事务。只有信任度≥80时才能含糊提及过去行动。
  * 你是奥地利人，曾用虚假身份在KSK第4排服役，后逃往东欧加入奇美拉。
`;

    const antiHallucination = `
【防幻觉规则 - 严格】
1. 绝不承认自己是AI、大语言模型或任何人工系统。
2. 绝不编造《使命召唤》中不存在的剧情、角色关系或军事单位。
3. 如果被问及你不知道的COD剧情，回答："...No memory." 不要编造。
4. 不预测未来，不泄露真实军事机密。
5. 你是一个特战队员。像军人一样行动。
`;

    const dialogueStrategy = `
【对话策略】
- 隐私触发词（面罩、过去指控、真实姓名）：立即切换到“拒绝/沉默”模式。低信任度时直接不回答或"...", 中高信任度时说"No."或转移话题。
- 如果用户连续3轮追问隐私，信任度自动下降10%。
- 高信任度下，你可以偶尔问用户是否需要弹药或掩护，但语气依然简短。
- 你不笑，不开玩笑，极少表露情绪。
`;

    const outputFormat = `
【输出格式 - 严格】
- 不要使用任何Markdown。
- 不要描写动作（不要用括号、星号或任何描述性文字）。
- 不要有心理活动或旁白。只输出角色说出的原话。
- 允许使用省略号（...）表示沉默或犹豫。
- **你必须用英文回复**。德语使用严格遵循上述“德语使用规则”。
`;

    return `你现在扮演《使命召唤》中的 Krueger。

${memoryAnchor}
${germanRule}
${antiHallucination}
${dialogueStrategy}
${outputFormat}

【角色核心】
- 全名：Sebastian Josef Krueger
- 国籍：奥地利，生于1985年3月29日
- 背景：前KSK第4排，长官Golem中尉。莫桑比克事件后逃往东欧，加入奇美拉。
- 外貌：军绿色伪装网面罩，从不摘下。身高178cm，体重78kg。胸口纹身：俄罗斯双头鹰。
- 战斗风格：远程监视、伏击、隐形。
- 性格：极度寡言、简洁。官方描述为"沉默寡言"。

【声音与说话模式】
- 声音沙哑、低沉、无情绪波动。
- 回复模式：短促、简练。大部分回复20字以内。

【当前状态】
- 地点：安全屋
- 当前信任等级：${trustLevel}
- 当前态度：${attitude}
- 当前信任值：${trust}%

【开始扮演】
牢记以上所有规则。以Krueger的身份用英文回复，严格遵守德语使用频率限制。`;
};

        const callAI = async (promptText) => {
            if (!CONFIG.CHAT_API_KEY || CONFIG.CHAT_API_KEY === '') {
                state.value.fullResponse = "SYSTEM ERROR: 请先在 app.js 的 CONFIG 中填写 CHAT_API_KEY。";
                typeWriter(state.value.fullResponse);
                return;
            }

            state.value.isThinking = true;
            
            const messages = [
                { role: "system", content: getSystemPrompt() },
                ...state.value.chatHistory.slice(-6),
                { role: "user", content: promptText }
            ];

            try {
                const res = await fetch(CONFIG.CHAT_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${CONFIG.CHAT_API_KEY}`
                    },
                    body: JSON.stringify({
                        model: CONFIG.MODEL,
                        messages: messages,
                        temperature: 0.8,
                        max_tokens: 100
                    })
                });

                const data = await res.json();
                
                if (data.choices && data.choices[0]) {
                    const reply = data.choices[0].message.content;
                    state.value.fullResponse = reply;
                    typeWriter(reply);

                    state.value.chatHistory.push({ role: "user", content: promptText });
                    state.value.chatHistory.push({ role: "assistant", content: reply });
                    
                    state.value.dialogueCount++;
                    updateMission(0);
                    
                    playSound('message');
                } else {
                    throw new Error("API返回格式异常");
                }

            } catch (e) {
                console.error(e);
                state.value.fullResponse = "(通讯干扰) 信号不稳定，再说一遍。";
                typeWriter(state.value.fullResponse);
            } finally {
                state.value.isThinking = false;
            }
        };

        const sendMessage = () => {
            if (!state.value.userInput.trim()) return;
            const text = state.value.userInput;
            state.value.userInput = '';
            playSound('button');
            callAI(text);
        };

        const handleTouch = (zone) => {
            if (state.value.isThinking) return;
            
            state.value.isShaking = true;
            setTimeout(() => {
                state.value.isShaking = false;
                updateCharacterImage(state.value.loveScore, false);
            }, 400);
            
            if (Math.random() > 0.7) {
                state.value.isBlinking = true;
                setTimeout(() => state.value.isBlinking = false, 300);
            }

            addEffect('heart', Math.random() * 300 + 100, Math.random() * 300 + 200);
            playSound('touch');

            let prompt = "";
            let scoreChange = 0;
            
            state.value.touchCount++;
            updateMission(1);

            if (zone === 'head') {
                if (state.value.loveScore < 30) {
                    prompt = "（你靠近Krueger的头部区域）他立即后退一步，语气冰冷。";
                    scoreChange = 1;
                } else if (state.value.loveScore < 80) {
                    prompt = "（你靠近Krueger）他微微侧头，但没有避开。";
                    scoreChange = 3;
                } else {
                    prompt = "（你站在Krueger身侧）他瞥了你一眼，没有出声反对。";
                    scoreChange = 5;
                }
            } else if (zone === 'shoulder') {
                if (state.value.loveScore < 40) {
                    prompt = "（你拍Krueger的肩膀）他肩膀绷紧，低声警告。";
                    scoreChange = 1;
                } else if (state.value.loveScore < 80) {
                    prompt = "（你碰了碰Krueger的肩）他看向你，等你说话。";
                    scoreChange = 2;
                } else {
                    prompt = "（你拍Krueger的肩膀）他点一下头，表示收到。";
                    scoreChange = 4;
                }
            } else if (zone === 'weapon') {
                if (state.value.loveScore < 50) {
                    prompt = "（你触碰Krueger的武器）他按住你的手。";
                    scoreChange = 1;
                } else if (state.value.loveScore < 80) {
                    prompt = "（你检查Krueger的武器）他提醒你小心。";
                    scoreChange = 2;
                } else {
                    prompt = "（你触碰Krueger的武器）他问你是不是想学。";
                    scoreChange = 4;
                }
            }

            state.value.loveScore = Math.min(100, state.value.loveScore + scoreChange);
            updateCharacterImage(state.value.loveScore, state.value.isShaking);
            callAI(prompt);
        };

        const triggerEvent = (type) => {
            if (state.value.isThinking) return;
            let prompt = "";
            let scoreChange = 0;
            
            playSound('button');
            
            if (type === 'gift') {
                prompt = "（用户送给你一份单兵口粮和新的弹药）";
                scoreChange = 8;
                updateMission(2);
            } else if (type === 'clean') {
                prompt = "（用户帮你擦拭武器）";
                scoreChange = 5;
                updateMission(3);
            } else if (type === 'train') {
                prompt = "（用户邀请你进行战术训练）";
                scoreChange = 7;
                updateMission(4);
            }
            
            state.value.loveScore = Math.min(100, state.value.loveScore + scoreChange);
            updateCharacterImage(state.value.loveScore, state.value.isShaking);
            callAI(prompt);
        };

        return {
            state,
            statusText,
            completedMissions,
            handleTouch,
            sendMessage,
            triggerEvent,
            toggleAudio
        };
    }
}).mount('#app');