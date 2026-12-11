import mongoose from "mongoose"

const userSchema=new mongoose.Schema({
    name:{
        type:String,
        required:true,
        trim:true
    },
    email:{
        type:String,
        required:true,
        unique:true,
        lowercase:true,
        trim:true
    },
    role:{
        type:String,
        enum:["admin","member"],
        default:"member"
    },
    passwordHash:{
        type:String,
        required:true
    }
});
const User=mongoose.model("User",userSchema,"users");
export default User;