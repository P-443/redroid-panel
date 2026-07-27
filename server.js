
const express=require('express');
const {exec}=require('child_process');
const app=express();
app.use(express.static('public'));
app.post('/reset',(req,res)=>{
 exec('docker compose down -v && docker compose up -d redroid',(e)=>{});
 res.json({status:'starting'});
});
app.listen(3000);
