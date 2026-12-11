import test from "node:test";
import assert from "node:assert/strict";
import WorkspaceUserMap from "../src/models/WorkspaceUserMap.js";
import workspaceHandler from "../src/sockets/WorkspaceHandler.js";

const userId="0123456789abcdef01234567";
const workspaceId="abcdef0123456789abcdef01";

test("workspace handler checks membership and targets user and workspace rooms",async(t)=>{
    let membership=null;
    const lookup=t.mock.method(WorkspaceUserMap,"exists",async()=>membership);
    const calls=[];
    const io={
        in:(room)=>({
            socketsJoin:async(target)=>calls.push(["join",room,target]),
            socketsLeave:async(target)=>calls.push(["leave",room,target]),
        }),
        to:(room)=>({emit:(event,data)=>calls.push(["emit",room,event,data])}),
    };
    const {joinRoom,leaveRoom,broadCastEvent}=workspaceHandler(io);
    await assert.rejects(joinRoom(userId,"invalid"),/Invalid/);
    assert.equal(lookup.mock.callCount(),0);
    await assert.rejects(joinRoom(userId,workspaceId),/not mapped/);
    assert.deepEqual(calls.pop(),["leave",`user${userId}`,`workspace${workspaceId}`]);
    membership={_id:"membership"};
    await joinRoom(userId,workspaceId.toUpperCase());
    assert.deepEqual(calls.pop(),["join",`user${userId}`,`workspace${workspaceId}`]);
    assert.equal(lookup.mock.calls.at(-1).arguments[0].userId,userId);
    await leaveRoom(userId,workspaceId);
    assert.deepEqual(calls.pop(),["leave",`user${userId}`,`workspace${workspaceId}`]);
    broadCastEvent(workspaceId,"task_updated",{id:"task"});
    assert.deepEqual(calls.pop(),["emit",`workspace${workspaceId}`,"task_updated",{id:"task"}]);
    assert.throws(()=>broadCastEvent(workspaceId,"",{}),/Event name/);
});