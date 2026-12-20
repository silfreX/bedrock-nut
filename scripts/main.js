import { world, system, GameMode } from "@minecraft/server";
import { SimulatedPlayer, spawnSimulatedPlayer } from "@minecraft/server-gametest";
// import {  }

let allRobots = [];
const introcuctionText = `§6=================================
§6nut 是一个辅助生存的附加包，主要通过聊天框命令实现功能。§f

§6命令手册：
§f所有命令按  [命令 + 参数] 的形式执行
§6【-rb】命令§f - 控制假人的创建
    无参数：以默认名称、在当前位置、当前维度创建假人
    参数：
    §6 ls §f - 查看所有假人
    §6 na §f - 指定名称
    §6 pos§f - 指定位置，格式 x y z
    §6 dime§f - 指定维度

§6【-rm】命令§f - 控制假人的移除
    无参数：以面前假人(若有)为目标
    参数：
    §6 all§f - 选中所有记录的假人
    §6 @a §f - 搜寻并选中现在所有的假人
    §6 假人名§f - 自行输入要删除的假人
§6=================================
`

system.beforeEvents.startup.subscribe(() => {
    console.log("[nut 正在加载]")
    system.runTimeout(() => { world.sendMessage("§6[nut 正在运行: 聊天栏输入 -nut 查看介绍...]") }, 30)
})


// ========= 玩家加入时恢复 =========
world.afterEvents.playerSpawn.subscribe((event) => {
    if (!event.initialSpawn) return;
    if(event.player  instanceof SimulatedPlayer) return;

    // 延迟一下，确保玩家完全加载后再恢复假人
    system.runTimeout(() => {
        loadRobotData();
    }, 20);
});


world.beforeEvents.chatSend.subscribe((event) => {
    const retrunMessage = "";
    const player = event.sender;
    const chatMeaasge = event.message;

    if (chatMeaasge.startsWith('-')) {
        event.cancel = true;
        if (chatMeaasge.length <= 1) { player.sendMessage("§c[无效命令]"); return; }
    }


    const splitedCmd = chatMeaasge.split(" ");
    const cmdName = splitedCmd[0];
    const cmdArgs = [];
    for (let i = 0; i < splitedCmd.length; i++) if (i > 0 && splitedCmd[i] !== "") cmdArgs.push(splitedCmd[i]);

    switch (cmdName) {
        case "-nut": {
            world.sendMessage(introcuctionText)

            break
        };

        case "-rb": {

            /*
                na - 名字
                pos - 位置
                dime - 维度

            */
            let robotName = "robot_";
            let robotPosition = player.location;
            let robotDimension = player.dimension;

            for (let i = 0; i < cmdArgs.length; i++) {
                // if(cmdArgs[i] === "") continue;

                if (cmdArgs[i] === "ls") {

                    player.sendMessage(`[所有假人(${allRobots.length.toString()})]:`)
                    if (allRobots.length <= 0) { player.sendMessage("[无]"); return; }
                    allRobots.forEach(e => player.sendMessage(`[${e.name}]`))
                    return;;
                }
                if (cmdArgs[i] === "na" && (i + 1) < cmdArgs.length) {
                    robotName = cmdArgs[i + 1];
                }
                if (cmdArgs[i] == "pos" && (i + 1) < cmdArgs.length) {
                    const robotPositionX = Number(cmdArgs[i + 1]);
                    const robotPositionY = Number(cmdArgs[i + 2]);
                    const robotPositionZ = Number(cmdArgs[i + 3]);

                    if (Number.isNaN(robotPositionX) && Number.isNaN(robotPositionY) && Number.isNaN(robotPositionZ)) { player.sendMessage("§c[pos 位置参数错误]"); event.cancel; }
                    robotPosition = { x: robotPositionX, y: robotPositionY, z: robotPositionZ };
                }
                if (cmdArgs[i] == "dime" && (i + 1) < cmdArgs.length) {
                    if (!(cmdArgs[i + 1] === "overworld" || cmdArgs[i + 1] == "nether" || cmdArgs[i + 1] === "the_end")) { player.sendMessage("§c[dime 维度参数错误]"); event.cancel; }

                    robotDimension = world.getDimension(cmdArgs[i + 1]);
                }
            }
            if (robotName === "robot_") { robotName += (allRobots.length + 1).toString() }
            else robotName = "robot_" + robotName;

            //    console.log(robotPosition)
            createRobot(player, robotName, robotPosition, robotDimension);
            break;
        }
        case "-rm": {

            let removeRobots = [];

            if (cmdArgs.length <= 0 && allRobots.length > 0) {
                const viewHits = player.getEntitiesFromViewDirection({ type: "minecraft:player", maxDistance: 3 });
                const viewEneity = viewHits[0].entity;
                if (viewHits.length > 0 && viewEneity instanceof SimulatedPlayer) removeRobots.push(viewEneity);
            } else
                for (let i = 0; i < cmdArgs.length; i++) {


                    if (cmdArgs[i] === "all") {
                        removeRobots = [...allRobots];
                    }
                    if (cmdArgs[i] === "@a") {
                        const players = world.getPlayers();
                        players.forEach((player) => { if (player instanceof SimulatedPlayer) removeRobots.push(player) })
                    }

                    allRobots.forEach(e => {
                        if ((e.name === cmdArgs[i]) && e instanceof SimulatedPlayer) {
                            removeRobots.push(e);
                        }
                    })
                }

            removeRobots = [...new Set(removeRobots)];  // 去重
            system.run(() => {
                if (removeRobots.length <= 0) { world.sendMessage("§c[无效假人名]") }
                let isRemoveAll = false;
                if ((removeRobots.length === allRobots.length) && removeRobots.length > 1) isRemoveAll = true;
                if (isRemoveAll) world.sendMessage("§a[移除所有假人成功]");

                removeRobots.forEach(e => {
                    if (!isRemoveAll) world.sendMessage(`§a[移除假人 ${e.name} 成功]`)
                    if (e.isValid) e.remove();
                })
                allRobots = allRobots.filter(e => e.isValid);
            })

            break;
        }
    }

})

// ========= 玩家离开时保存 =========
world.beforeEvents.playerLeave.subscribe((event) => {
    if(event.player  instanceof SimulatedPlayer) return;
    world.sendMessage("[开始保存假人数据]");
    saveRobotData();
});


world.afterEvents.entityDie.subscribe((event) => {

    if (!(event.deadEntity instanceof SimulatedPlayer)) return;
    const robot = event.deadEntity;
    system.run(() => robot.respawn())
});
system.runInterval(() => {
    allRobots.forEach(robot => {
        if (robot.isValid) {
            const health = robot.getComponent("minecraft:health");
            if (health && health.currentValue <= 0) {
                system.run(() => robot.respawn());
            }
        }
    })
}, 200);


function createRobot(player, robotName, robotPosition, robotDimension,) {
    const robotDimensionLocation = {
        dimension: robotDimension,
        x: robotPosition.x,
        y: robotPosition.y,
        z: robotPosition.z
    }

    system.run(() => {
        const newRobot = spawnSimulatedPlayer(robotDimensionLocation, robotName, GameMode.Survival);
        if (!newRobot) { player.sendMessage(`§c[假人 ${robotName} 创建失败]`); return; };

        newRobot.addTag("nutRobot");

        allRobots.push(newRobot);
        world.sendMessage(`§a[假人 ${robotName} 创建成功]`);
    })
}


// ========= 保存假人数据 =========
function saveRobotData() {
    const data = allRobots
        .filter(r => r.isValid)
        .map(r => ({
            name: r.name,
            x: r.location.x,
            y: r.location.y,
            z: r.location.z,
            dimensionId: r.dimension.id
        }));

    world.setDynamicProperty("nut:lastRobotDatas", JSON.stringify(data));
}

let hasRestored = false; // 一次性恢复锁

// 检查指定维度、指定位置附近是否已有假人
function hasRobotNear(dimension, location, name) {
    // 查询附近玩家类实体（含假人）
    const entities = dimension.getEntities({
        type: "minecraft:player",
        location: { x: location.x, y: location.y, z: location.z },
        maxDistance: 2 // 允许 2 格误差，防止坐标微小偏移
    });

    return entities.some(e =>
        e instanceof SimulatedPlayer &&
        (e.name === name || e.hasTag("nutRobot"))
    );
}

function loadRobotData() {
    if (hasRestored) return;

    const raw = world.getDynamicProperty("nut:lastRobotDatas");
    if (!raw || typeof raw !== "string") return;

    let list;
    try {
        list = JSON.parse(raw);
    } catch {
        return;
    }
    if (!Array.isArray(list) || list.length === 0) return;

    hasRestored = true;
    world.sendMessage("[正在恢复假人]");

    for (const d of list) {
        if (!d?.name || !d?.dimensionId) continue;

        let dim;
        try {
            dim = world.getDimension(d.dimensionId);
        } catch {
            continue;
        }

        const loc = {
            dimension: dim,
            x: Number(d.x),
            y: Number(d.y),
            z: Number(d.z)
        };

        if (Number.isNaN(loc.x) || Number.isNaN(loc.y) || Number.isNaN(loc.z)) continue;

        // 先判断目标位置是否已有假人
        if (hasRobotNear(dim, loc, d.name)) {
            world.sendMessage(`§e[跳过] ${d.name} 已存在`);
            continue;
        }

        system.run(() => {
            const newRobot = spawnSimulatedPlayer(loc, d.name, GameMode.Survival);
            if (!newRobot) return;

            newRobot.addTag("nutRobot");
            allRobots.push(newRobot);
            world.sendMessage(`§a[假人 ${d.name} 恢复成功]`);
        });
    }

    // 恢复完成后清空待恢复数据，避免下次重进重复恢复
    world.setDynamicProperty("nut:lastRobotDatas", JSON.stringify([]));
}

