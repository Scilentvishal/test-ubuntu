module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("CrimeCheck", "userId", {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: "Users", // Name of the Users table
        key: "id", // Primary key in Users table
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    });
  },

  down: async (queryInterface) => {
    await queryInterface.removeColumn("CrimeCheck", "userId");
  },
};
