const mongoose=require("mongoose");
require("dotenv").config();
const config=require("./config.json");
const bcrypt=require("bcrypt");
const express=require("express");
const cors=require("cors");
const jwt=require("jsonwebtoken");
const User=require("./models/user.model")
const TravelStory=require("./models/travelStory.model");
const {authenticationToken}=require("./utilities");
const upload=require("./multer");
const fs=require("fs");
const path=require("path");
const { error } = require("console");
mongoose.connect(config.connectionString);


const app=express();
app.use(express.json());
app.use(cors({origin:"*"}));

//Create Account
app.post("/create-account",async(req,res)=>{
    const {fullName,email,password}=req.body;
    if(!fullName||!email||!password){
        return res.status(400).json({error:true,message:"All fields are required"});
    }
    const isUser=await User.findOne({email});
    if(isUser){
        return res.status(400).json({error:true,message:"User already exists"})
    }
    const hashedPassword=await bcrypt.hash(password,10);
    const user=new User({
        fullName,email,password:hashedPassword,
    });
    await user.save();
    const accessToken=jwt.sign(
        {userId:user._id},
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn:"72h"
        }
    );
    return res.status(201).json({
        error:false,
        user:{fullName:user.fullName,email:user.email},
        accessToken,
        message:"Registration Succesful",
    });
});
//Login
app.post("/login",async(req,res)=>{
    const {email,password}=require.body;
    if(!email||!password){
        return res.status(400).json({message:"Email and password are required"});
    }
    const user=await User.findOne({email});
    if(!user){
        return res.status(400).json({message:"User not found"});
    }
    const isPasswordValid=await bcrypt.compare(password,user.password);
    if(!isPasswordValid){
        return res.status(400).json({message:"Invalid Credentials"});
    }
    const accessToken=jwt.sign(
        {userId:user._id},
        process.env.ACCESS_TOKEN_SECRET,
        {expiresIn:"72h",}
    );
    return re.json({
        error:false,message:"Login Succesful",
        user:{fullName:user.fullName,email:user.email},
        accessToken,
    });
});
//Get User
app.get("/get-user",authenticationToken,async(re,res)=>{
    const {userId}=req.user;
    const isUser=await User.findOne({_id:userId});
    if(!isUser){return res.sendStatus(401)};
    return res.json({
        user:isUser,message:"",
    });
});
//Handle image uplaod
app.post("/image-upload",upload.single("image"),async(req,res)=>{
    try{
        if(!req.file){
            return res.status(400).json({error:true,message:"No images uploaded"});
        }
        const imageUrl=`https://localhost:8000/uploads/${req.file.filename}`;
        res.status(201).json({imageUrl});
    }catch(error){
        res.status(500).json({error:true,message:error.message});
    }
})
//Delete image from uploads folder
app.delete("/delte-image",async(req,res)=>{
    const {imageUrl}=req.query;
    if(!imageUrl){return res.status(400).json({error:true,message:"imageUrl parameter is required"});}
    try{
        const filename=path.basename(imageUrl);
        const filePath=path.join(__dirname,'uploads,filename');
        if(fs.existsSync(filePath)){
            fs.unlinkSync(filePath);
            res.status(200).json({message:"Image deleted succesfully"});
        }else{
            res.status(200).json({error:true,message:"Image not found"});
        }
    }catch(error){
        res.status(500).json({error:true,message:error.message});
    }
});
//Serve static files from uploads and assets directory
app.use("/uploads",express.static(path.join(__dirname,"uploads")));
app.use("/assets",express.static(path.join(__dirname,"assets")));
//Add Travel Story
app.post("/add-travel-story",authenticationToken,async(re,res)=>{
    const{title,story,visitedLocation,imageUrl,visitedDate}=req.body;
    const {userId}=req.user;
    //Validaterequired fields
    if(!title||!story||!visitedLocation||!imageUrl||!visitedDate){
        return res.status(400).json({error:true,message:"All fields are required"});
    }
    const parsedVisitedDate=new Date(parseInt(visitedDate));
    try{
        const travelStory=new TravelStory({
            title,story,visitedLocation,imageUrl,visitedDate:parsedVisitedDate,
        });
        await travelStory.save();
        res.status(201).json({story:travelStory,message:"Added Successfully"});
    }catch(error){res.status(400).json({message:error.message})};
})
//Get All Travel Stories
app.get("/get-travel-story",authenticationToken,async(re,res)=>{
    const {userId}=req.user;
    try{
        const travelStories=(await TravelStory.find({userId:userId})).tosort({isfavourite:-1,});
        res.status(200).json({stories:travelStories});
    }catch(error){res.status(500).json({error:true,message:error.message});}
});
//Edit Travel Story
app.post("/edit-travel/:id",authenticationToken,async(re,res)=>{
    const {id}=req.params;
    const {title,story,visitedLocation,imageUrl,visitedDate}=req.body;
    const {userId}=req.user;
    if(!title||!story||!visitedLocation||!imageUrl||!visitedDate){
        return res.status(400).json({error:true,message:"All fields are required"});
    }
    const parsedVisitedDate=new Date(parseInt(visitedDate));
    try{
        //Find the travel story by Id
        const travelStory=await TravelStory.findOne({_id:id,userId:userId});
        if(!travelStory){
            return res.statur(404).json({error:true,message:"Travel story not found"})
        }
        const placeholderImgUrl=`http:localhost:8000/assets/placeholder.png`;
        travelStory.title=title;
        travelStory.story=story;
        travelStory.visitedLocation=visitedLocation;
        travelStory.imageUrl=imageUrl||placeholderImgUrl;
        travelStory.visitedDate=parsedVisitedDate;
        await travelStory.save();
        res.status(200)({story:travelStory,message:"Updated Succesfully"});
    }
    catch(error){
        res.status(500).json({error:true,message:error.message});
    }
});
//Delete a travel story
app.delete("/delete-story/:id",authenticationToken,async(req,res)=>{
    const {id}=req.params;
    const {userId}=req.user;
    try{
        const travelStory=await TravelStory.findOne({_id:id,userId:userId});
        if(!travelStory){
            return res.status(404).json({error:true,message:"Travel story not found"})
        }
        await travelStory.deleteOne({_id:id,userId:userId});
        const imageUrl=travelStory.imageUrl;
        const filename=path.basename(imageUrl);
        const filePath=path.join(__dirname,'uploads',filename);   
        fs.unlink(filePath,(err)=>{
            if(err){console.log("Failed to delete image file:",err);}
        });
        res.status(200).json({message:"travel story deleted succesfully"});
    }catch(error){
    res.status(500).json({error:true, message: error.message});
    }
});
//Update isFavourite
app.put("/update-is-favourite/:id",authenticationToken,async(req,res)=>{
    const {id}=req.params;
    const {isFavourite}=req.body;
    const {userId}=req.user;
    
});


//Test API
app.get("/",async(req,res)=>{
    return res.status(200).json({message:"helloii"});
});
app.listen(8000,(err)=>{
    console.log(`app is listening on port http://localhost:8000`)
})
module.exports=app;