import mongoose from "mongoose"

const taskSchema=new mongoose.Schema({
    title:{
        type:String,
        required:true,
        trim:true
    },
    description:{
        type:String,
        required:false,
    },
    owner:{
        type:String,
        required:true,
        trim:true
    },
    userId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true,
        index:true
    },
    workspaceId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Workspace",
        default:null,
        index:true
    },
    status:{
        type:String,
        enum:["todo","in-progress","done"],
        default:"todo"
    },
    attachments: [{
        secureUrl: {
            type: String,
            required: true,
        },
        publicId: {
            type: String,
            required: true,
        },
    }],
});
const Task=mongoose.model("Task",taskSchema,"tasks");
export default Task;