import { Hono } from 'hono';

export const countiesRoutes = new Hono();

countiesRoutes.get('/', async (c) => {
  return c.json([
    { name:'Nairobi',region:'Central',avg_cost_sqm:28000,soil:'Volcanic clay',climate:'Sub-humid',population:'4.4M' },
    { name:'Mombasa',region:'Coast',avg_cost_sqm:25000,soil:'Coral limestone',climate:'Tropical',population:'1.2M' },
    { name:'Kisumu',region:'Western',avg_cost_sqm:20000,soil:'Black cotton',climate:'Lake basin',population:'1.1M' },
    { name:'Nakuru',region:'Rift Valley',avg_cost_sqm:22000,soil:'Volcanic',climate:'Highland',population:'570K' },
    { name:'Kiambu',region:'Central',avg_cost_sqm:26000,soil:'Red volcanic',climate:'Sub-humid',population:'2.4M' },
    { name:'Uasin Gishu',region:'Rift Valley',avg_cost_sqm:19000,soil:'Clay loam',climate:'Highland',population:'1.2M' },
    { name:'Kilifi',region:'Coast',avg_cost_sqm:18000,soil:'Sandy coastal',climate:'Tropical',population:'1.5M' },
    { name:'Machakos',region:'Eastern',avg_cost_sqm:21000,soil:'Black cotton',climate:'Semi-arid',population:'1.4M' },
    { name:'Meru',region:'Eastern',avg_cost_sqm:20000,soil:'Volcanic loam',climate:'Highland',population:'1.5M' },
    { name:'Nyeri',region:'Central',avg_cost_sqm:23000,soil:'Red volcanic',climate:'Highland',population:'760K' },
    { name:'Narok',region:'Rift Valley',avg_cost_sqm:17000,soil:'Sandy loam',climate:'Semi-arid',population:'990K' },
    { name:'Embu',region:'Eastern',avg_cost_sqm:19000,soil:'Volcanic',climate:'Highland',population:'600K' },
    { name:'Kakamega',region:'Western',avg_cost_sqm:17500,soil:'Clay',climate:'Sub-humid',population:'1.9M' },
    { name:'Bungoma',region:'Western',avg_cost_sqm:16000,soil:'Black cotton',climate:'Sub-humid',population:'1.7M' },
    { name:'Laikipia',region:'Central',avg_cost_sqm:18000,soil:'Mixed',climate:'Semi-arid',population:'518K' },
  ]);
});
