const config = require("config.json");
const axios = require("axios");
const db = require("../_helpers/db");

const apiPrice = 30 + 30 * (0.18);

module.exports = {
    getIndividualVerification,
    addLegalIndividualData,
    updateLegalIndividualData,
    getLegalIndividualData,
    getBusinessVerification,
    addLegalBusinessData,
    updateLegalBusinessData,
    getLegalBusinessData
};

async function checkBalance(user_id) {
    const account = await db.Account.findByPk(user_id);
    if (!account) {
        throw { status: 404, message: "User account not found" };
    }
    return { credit: account.availableCredit };
}

async function deductBalance(user_id) {
    const account = await db.Account.findByPk(user_id);
    if (!account) {
        throw { status: 404, message: "User account not found" };
    }
    account.availableCredit -= apiPrice;
    await account.save();
}

async function getIndividualVerification({ pan_no, user_id }) {
    try {
        const balance = await checkBalance(user_id);
        if (balance.credit < apiPrice) {
            throw { status: 402, message: "Insufficient balance" };
        }

        await deductBalance(user_id);

        const response = await axios.get('https://crime.getupforchange.com/api/v3/status', {
            auth: {
                user: config.crimeDataApiKey,
                pass: ''
            },
            params: {
                pan_no: pan_no
            }
        });

        if (response.data.success) {
            const legalData = await addLegalIndividualData({
                userId: user_id,
                panNumber: pan_no,
                name: response.data.name,
                dateOfBirth: response.data.dateOfBirth,
                gender: response.data.gender,
                address: response.data.address,
                criminalRecords: response.data.criminalRecords,
                legalCases: response.data.legalCases,
                verificationStatus: 'verified',
                verificationDate: new Date()
            });
            return { status: 200, data: legalData };
        } else {
            throw { status: 400, message: 'Failed to fetch crime data' };
        }
    } catch (error) {
        console.error('Error in getIndividualVerification:', error.message);
        if (error.response) {
            throw { status: error.response.status, message: error.response.data };
        }
        throw error;
    }
}

async function addLegalIndividualData(data) {
    try {
        const legalData = await db.LegalIndividualData.create({
            userId: data.userId,
            panNumber: data.panNumber,
            name: data.name,
            dateOfBirth: data.dateOfBirth,
            gender: data.gender,
            address: data.address,
            criminalRecords: data.criminalRecords,
            legalCases: data.legalCases,
            verificationStatus: data.verificationStatus,
            verificationDate: data.verificationDate
        });

        return { status: 201, data: legalData };
    } catch (error) {
        console.error('Error adding legal individual data:', error.message);
        throw { status: 500, message: 'Error adding legal individual data' };
    }
}

async function updateLegalIndividualData(userId, data) {
    try {
        const legalData = await db.LegalIndividualData.findOne({ where: { userId: userId } });

        if (!legalData) {
            throw { status: 404, message: 'Legal individual data not found' };
        }

        await legalData.update({
            name: data.name,
            dateOfBirth: data.dateOfBirth,
            gender: data.gender,
            address: data.address,
            criminalRecords: data.criminalRecords,
            legalCases: data.legalCases,
            verificationStatus: data.verificationStatus,
            verificationDate: data.verificationDate
        });

        return { status: 200, data: legalData };
    } catch (error) {
        console.error('Error updating legal individual data:', error.message);
        if (error.status) {
            throw error;
        }
        throw { status: 500, message: 'Error updating legal individual data' };
    }
}

async function getLegalIndividualData(userId) {
    try {
        const legalData = await db.LegalIndividualData.findOne({ where: { userId: userId } });

        if (!legalData) {
            throw { status: 404, message: 'Legal individual data not found' };
        }

        return { status: 200, data: legalData };
    } catch (error) {
        console.error('Error fetching legal individual data:', error.message);
        if (error.status) {
            throw error;
        }
        throw { status: 500, message: 'Error fetching legal individual data' };
    }
}

async function getBusinessVerification({ cin_no, user_id }) {
    try {
        const balance = await checkBalance(user_id);
        if (balance.credit < apiPrice) {
            throw { status: 402, message: "Insufficient balance" };
        }

        await deductBalance(user_id);

        const response = await axios.get('https://crime.getupforchange.com/api/v3/status', {
            auth: {
                username: config.businessDataApiKey,
                password: ''
            },
            params: {
                cin_no: cin_no
            }
        });

        if (response.data.success) {
            const legalData = await addLegalBusinessData({
                userId: user_id,
                cinNumber: cin_no,
                companyName: response.data.companyName,
                registrationDate: response.data.registrationDate,
                registeredAddress: response.data.registeredAddress,
                directors: response.data.directors,
                legalCases: response.data.legalCases,
                financialStatus: response.data.financialStatus,
                verificationStatus: 'verified',
                verificationDate: new Date()
            });
            return { status: 200, data: legalData };
        } else {
            throw { status: 400, message: 'Failed to fetch business data' };
        }
    } catch (error) {
        console.error('Error in getBusinessVerification:', error.message);
        if (error.response) {
            throw { status: error.response.status, message: error.response.data };
        }
        throw error;
    }
}

async function addLegalBusinessData(data) {
    try {
        const legalData = await db.LegalBusinessData.create({
            userId: data.userId,
            cinNumber: data.cinNumber,
            companyName: data.companyName,
            registrationDate: data.registrationDate,
            registeredAddress: data.registeredAddress,
            directors: data.directors,
            legalCases: data.legalCases,
            financialStatus: data.financialStatus,
            verificationStatus: data.verificationStatus,
            verificationDate: data.verificationDate
        });

        return { status: 201, data: legalData };
    } catch (error) {
        console.error('Error adding legal business data:', error.message);
        throw { status: 500, message: 'Error adding legal business data' };
    }
}

async function updateLegalBusinessData(userId, data) {
    try {
        const legalData = await db.LegalBusinessData.findOne({ where: { userId: userId } });

        if (!legalData) {
            throw { status: 404, message: 'Legal business data not found' };
        }

        await legalData.update({
            companyName: data.companyName,
            registrationDate: data.registrationDate,
            registeredAddress: data.registeredAddress,
            directors: data.directors,
            legalCases: data.legalCases,
            financialStatus: data.financialStatus,
            verificationStatus: data.verificationStatus,
            verificationDate: data.verificationDate
        });

        return { status: 200, data: legalData };
    } catch (error) {
        console.error('Error updating legal business data:', error.message);
        if (error.status) {
            throw error;
        }
        throw { status: 500, message: 'Error updating legal business data' };
    }
}

async function getLegalBusinessData(userId) {
    try {
        const legalData = await db.LegalBusinessData.findOne({ where: { userId: userId } });

        if (!legalData) {
            throw { status: 404, message: 'Legal business data not found' };
        }

        return { status: 200, data: legalData };
    } catch (error) {
        console.error('Error fetching legal business data:', error.message);
        if (error.status) {
            throw error;
        }
        throw { status: 500, message: 'Error fetching legal business data' };
    }
}
