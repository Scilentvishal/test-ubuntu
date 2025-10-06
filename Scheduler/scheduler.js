// const { Op } = require("sequelize");
// const db = require("./models");

async function deleteOldRecords() {
    console.log("deleteOldRecords function called...");
    try {
        // const sevenDaysAgo = new Date();
        // sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        // await db.YourModel.destroy({
        //   where: {
        //     createdAt: {
        //       [Op.lt]: sevenDaysAgo,
        //     },
        //   },
        // });

        console.log("Old records deleted successfully.");
    } catch (error) {
        console.error("Error deleting old records:", error);
    }
}

// Function to start the scheduler
function startScheduler() {
    setInterval(deleteOldRecords, 24 * 60 * 60 * 1000);
}

module.exports = startScheduler;
