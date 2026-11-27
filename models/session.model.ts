import { Schema, model } from 'mongoose';
const SessionSchema=new Schema({userId:{type:Schema.Types.ObjectId,ref:'GamerFestUser',required:true,index:true},sessionId:{type:String,required:true,index:true},refreshTokenHash:{type:String,required:true},expiresAt:{type:Date,required:true},revokedAt:{type:Date,default:null},userAgent:String,ipHash:String},{timestamps:true,versionKey:false}); SessionSchema.index({expiresAt:1},{expireAfterSeconds:0});
export const SessionModel=model('GamerFestSession',SessionSchema,'sessions');
